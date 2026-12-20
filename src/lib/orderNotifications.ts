import type { Order } from '../types';

export interface OrderAlertPreferences {
  soundEnabled: boolean;
  browserEnabled: boolean;
}

const PREFS_STORAGE_KEY = 'ministore_togo_order_alerts_v1';

const DEFAULT_PREFS: OrderAlertPreferences = {
  soundEnabled: true,
  browserEnabled: false
};

export function getOrderAlertPreferences(): OrderAlertPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<OrderAlertPreferences>;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      browserEnabled: typeof parsed.browserEnabled === 'boolean' ? parsed.browserEnabled : false
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveOrderAlertPreferences(prefs: OrderAlertPreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export type BrowserNotificationPermissionState = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtxCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtxCtor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtxCtor();
  }
  return sharedAudioCtx;
}

/**
 * Plays a gentle two-note shop chime synthesized via Web Audio API.
 * Zero external audio assets needed; fails silently if autoplay is blocked.
 */
export function playNewOrderChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Autoplay restriction before first user gesture.
      });
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, start: 0, duration: 0.22, gain: 0.16 }, // D5
      { freq: 880.0, start: 0.14, duration: 0.36, gain: 0.18 } // A5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gainNode.gain.setValueAtTime(0.0001, now + note.start);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.025);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }
  } catch {
    // Ignore browsers without Web Audio support.
  }
}

export async function showOrderBrowserNotification(
  order: Pick<Order, 'orderCode' | 'customerInfo' | 'totalXOF' | 'items'>,
  storeName: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const formattedTotal = `${Math.round(order.totalXOF).toLocaleString('fr-FR')} FCFA`;
  const title = `Nouvelle commande #${order.orderCode}`;
  const body = `${storeName} · ${order.customerInfo.fullName} (${itemCount} article${itemCount > 1 ? 's' : ''}) · ${formattedTotal}`;
  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `ministore-order-${order.orderCode}`
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification API below.
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
