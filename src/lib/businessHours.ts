import type { Store, StoreBusinessHours, StorePromoCode } from '../types/index.ts';

export const DEFAULT_BUSINESS_HOURS: StoreBusinessHours = {
  enabled: false,
  openTime: '08:30',
  closeTime: '19:00',
  days: [1, 2, 3, 4, 5, 6]
};

export const DAY_SHORT_LABELS: Array<{ day: number; label: string }> = [
  { day: 1, label: 'Lun' },
  { day: 2, label: 'Mar' },
  { day: 3, label: 'Mer' },
  { day: 4, label: 'Jeu' },
  { day: 5, label: 'Ven' },
  { day: 6, label: 'Sam' },
  { day: 0, label: 'Dim' }
];

const DAY_NAME_BY_INDEX: Record<number, string> = {
  0: 'dim.',
  1: 'lun.',
  2: 'mar.',
  3: 'mer.',
  4: 'jeu.',
  5: 'ven.',
  6: 'sam.'
};

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const PROMO_CODE_REGEX = /^[A-Z0-9_-]{3,20}$/;

function parseTimeToMinutes(hhmm: string): number {
  const m = TIME_HHMM_REGEX.exec((hhmm || '').trim());
  if (!m) return -1;
  return Number(m[1]) * 60 + Number(m[2]);
}

function formatFrenchTime(hhmm: string): string {
  const [h, m] = hhmm.split(':');
  return `${h}h${m}`;
}

export function sanitizeBusinessHours(raw: unknown): StoreBusinessHours | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const input = raw as Partial<StoreBusinessHours>;
  const enabled = Boolean(input.enabled);
  const openTime = typeof input.openTime === 'string' && TIME_HHMM_REGEX.test(input.openTime.trim())
    ? input.openTime.trim()
    : '08:30';
  const closeTime = typeof input.closeTime === 'string' && TIME_HHMM_REGEX.test(input.closeTime.trim())
    ? input.closeTime.trim()
    : '19:00';
  const rawDays = Array.isArray(input.days) ? input.days : [1, 2, 3, 4, 5, 6];
  const days = Array.from(
    new Set(
      rawDays
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
  ).slice(0, 7);

  if (!enabled && days.length === 0) {
    return { enabled: false, openTime, closeTime, days: [1, 2, 3, 4, 5, 6] };
  }

  return {
    enabled,
    openTime,
    closeTime,
    days: days.length > 0 ? days : [1, 2, 3, 4, 5, 6]
  };
}

export function formatBusinessDaysSummary(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return '7j/7';
  const ordered = [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d));
  if (ordered.length === 6 && !set.has(0)) return 'Lun – Sam';
  if (ordered.length === 5 && !set.has(0) && !set.has(6)) return 'Lun – Ven';
  return ordered.map((d) => DAY_NAME_BY_INDEX[d]).join(', ');
}

export interface StoreOpenStatus {
  hasSchedule: boolean;
  isOpen: boolean;
  badgeLabel: string;
  detailLabel: string;
  scheduleSummary: string;
}

/**
 * Resolves live Open / Closed status in Togo local time (Africa/Lome, UTC+0).
 */
export function resolveStoreOpenStatus(
  hours: StoreBusinessHours | undefined,
  nowMs: number = Date.now()
): StoreOpenStatus {
  if (!hours || !hours.enabled || !Array.isArray(hours.days) || hours.days.length === 0) {
    return {
      hasSchedule: false,
      isOpen: true,
      badgeLabel: '',
      detailLabel: '',
      scheduleSummary: ''
    };
  }

  const openMin = parseTimeToMinutes(hours.openTime);
  const closeMin = parseTimeToMinutes(hours.closeTime);
  if (openMin < 0 || closeMin < 0 || openMin === closeMin) {
    return {
      hasSchedule: false,
      isOpen: true,
      badgeLabel: '',
      detailLabel: '',
      scheduleSummary: ''
    };
  }

  // Togo uses UTC+0 year-round (Africa/Lome, no DST).
  const nowDate = new Date(nowMs);
  const day = nowDate.getUTCDay();
  const currentMin = nowDate.getUTCHours() * 60 + nowDate.getUTCMinutes();
  const openDaysSet = new Set(hours.days);
  const isTodayOpenDay = openDaysSet.has(day);
  const overnight = closeMin < openMin;
  const isOpen = overnight
    ? (isTodayOpenDay && currentMin >= openMin) ||
      (openDaysSet.has((day + 6) % 7) && currentMin < closeMin)
    : isTodayOpenDay && currentMin >= openMin && currentMin < closeMin;

  const scheduleSummary = `${formatBusinessDaysSummary(hours.days)} · ${formatFrenchTime(hours.openTime)} – ${formatFrenchTime(hours.closeTime)}`;

  if (isOpen) {
    return {
      hasSchedule: true,
      isOpen: true,
      badgeLabel: 'Ouvert',
      detailLabel: `Ferme à ${formatFrenchTime(hours.closeTime)}`,
      scheduleSummary
    };
  }

  if (isTodayOpenDay && currentMin < openMin) {
    return {
      hasSchedule: true,
      isOpen: false,
      badgeLabel: 'Fermé',
      detailLabel: `Ouvre à ${formatFrenchTime(hours.openTime)}`,
      scheduleSummary
    };
  }

  // Find next open day
  let nextDayLabel = '';
  for (let offset = 1; offset <= 7; offset++) {
    const candidateDay = (day + offset) % 7;
    if (openDaysSet.has(candidateDay)) {
      nextDayLabel = offset === 1 ? `demain ${formatFrenchTime(hours.openTime)}` : `${DAY_NAME_BY_INDEX[candidateDay]} ${formatFrenchTime(hours.openTime)}`;
      break;
    }
  }

  return {
    hasSchedule: true,
    isOpen: false,
    badgeLabel: 'Fermé',
    detailLabel: nextDayLabel ? `Ouvre ${nextDayLabel}` : scheduleSummary,
    scheduleSummary
  };
}

export function normalizePromoCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 20);
}

export function sanitizePromoCodes(raw: unknown): StorePromoCode[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: StorePromoCode[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<StorePromoCode>;
    const code = normalizePromoCode(String(obj.code || ''));
    if (!PROMO_CODE_REGEX.test(code) || seen.has(code)) continue;
    const discountType = obj.discountType === 'fixed' ? 'fixed' : 'percent';
    const rawValue = Math.round(Number(obj.discountValue) || 0);
    if (rawValue <= 0) continue;
    const discountValue =
      discountType === 'percent' ? Math.min(90, Math.max(1, rawValue)) : Math.min(5_000_000, rawValue);
    const minOrderXOF =
      typeof obj.minOrderXOF === 'number' && Number.isFinite(obj.minOrderXOF) && obj.minOrderXOF > 0
        ? Math.min(50_000_000, Math.round(obj.minOrderXOF))
        : undefined;

    seen.add(code);
    out.push({
      code,
      discountType,
      discountValue,
      ...(minOrderXOF !== undefined ? { minOrderXOF } : {}),
      isActive: obj.isActive !== false
    });
    if (out.length >= 15) break;
  }

  return out;
}

export interface PromoEvaluationResult {
  appliedPromo?: StorePromoCode;
  discountXOF: number;
  errorMessage?: string;
}

export function evaluatePromoCode(
  store: Pick<Store, 'promoCodes'> | undefined,
  subtotalXOF: number,
  rawCode?: string
): PromoEvaluationResult {
  const code = normalizePromoCode(rawCode || '');
  if (!code) {
    return { discountXOF: 0 };
  }
  const promoList = store?.promoCodes || [];
  const match = promoList.find((p) => p.isActive && normalizePromoCode(p.code) === code);
  if (!match) {
    return { discountXOF: 0, errorMessage: `Le code promo "${code}" est invalide ou inactif.` };
  }
  if (match.minOrderXOF && subtotalXOF < match.minOrderXOF) {
    return {
      discountXOF: 0,
      errorMessage: `Minimum d’achat requis pour ${match.code} : ${Math.round(match.minOrderXOF).toLocaleString('fr-FR')} FCFA.`
    };
  }
  const rawDiscount =
    match.discountType === 'percent'
      ? Math.round((subtotalXOF * match.discountValue) / 100)
      : Math.round(match.discountValue);
  // Keep discount strictly below subtotal so total order remains strictly positive.
  const discountXOF = Math.max(0, Math.min(rawDiscount, Math.max(0, subtotalXOF - 100)));
  return {
    appliedPromo: match,
    discountXOF
  };
}

export function isFreeDeliveryUnlocked(
  store: Pick<Store, 'freeDeliveryThresholdXOF'> | undefined,
  subtotalAfterDiscountXOF: number
): boolean {
  const threshold = Number(store?.freeDeliveryThresholdXOF || 0);
  return threshold > 0 && subtotalAfterDiscountXOF >= threshold;
}
