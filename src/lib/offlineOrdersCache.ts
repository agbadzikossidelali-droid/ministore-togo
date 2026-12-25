import { Order } from '../types';

const ORDERS_CACHE_PREFIX = 'ministore_orders_cache_v1_';
const MAX_CACHED_ORDERS_PER_STORE = 150;

interface CachedOrdersEntry {
  ownerUid: string;
  storeId: string;
  syncedAt: string;
  orders: Order[];
}

function getCacheKey(storeId: string): string {
  return `${ORDERS_CACHE_PREFIX}${storeId}`;
}

export function saveMerchantOrdersCache(
  ownerUid: string,
  storeId: string,
  orders: Order[],
  syncedAtIso?: string
): string {
  const syncedAt = syncedAtIso || new Date().toISOString();
  if (typeof localStorage === 'undefined' || !ownerUid || !storeId) {
    return syncedAt;
  }

  const trimmed = orders
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, MAX_CACHED_ORDERS_PER_STORE);

  const payload: CachedOrdersEntry = {
    ownerUid,
    storeId,
    syncedAt,
    orders: trimmed
  };

  try {
    localStorage.setItem(getCacheKey(storeId), JSON.stringify(payload));
  } catch {
    // Quota exceeded or storage blocked: retry with a smaller recent window
    try {
      const compact: CachedOrdersEntry = {
        ...payload,
        orders: trimmed.slice(0, 40)
      };
      localStorage.setItem(getCacheKey(storeId), JSON.stringify(compact));
    } catch {
      // Silently skip when localStorage is unavailable
    }
  }

  return syncedAt;
}

export function loadMerchantOrdersCache(
  ownerUid: string,
  storeId: string
): { orders: Order[]; syncedAt: string } | null {
  if (typeof localStorage === 'undefined' || !ownerUid || !storeId) {
    return null;
  }

  try {
    const raw = localStorage.getItem(getCacheKey(storeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedOrdersEntry>;
    if (
      !parsed ||
      parsed.ownerUid !== ownerUid ||
      parsed.storeId !== storeId ||
      !Array.isArray(parsed.orders)
    ) {
      return null;
    }
    return {
      orders: parsed.orders as Order[],
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : ''
    };
  } catch {
    return null;
  }
}

export function clearAllMerchantOrdersCaches(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(ORDERS_CACHE_PREFIX)) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}

export function formatLastSyncTime(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const timeStr = date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  if (isToday) return timeStr;

  const dateStr = date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit'
  });
  return `${dateStr} à ${timeStr}`;
}
