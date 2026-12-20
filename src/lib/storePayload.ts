import type {
  DeliveryZone,
  Store,
  StoreBusinessHours,
  StoreDeliverySettings,
  StorePromoCode,
  StoreSector,
  StoreSocialLinks
} from '../types';
import { DEFAULT_BUSINESS_HOURS, sanitizeBusinessHours, sanitizePromoCodes } from './businessHours';
import { isValidPublicImageUrl } from './urlValidation';

export const ALLOWED_STORE_SECTORS: ReadonlySet<StoreSector> = new Set<StoreSector>([
  'vetements',
  'chaussures',
  'sacs',
  'cosmetiques',
  'electronique',
  'alimentation',
  'maison',
  'materiaux',
  'autres'
]);

export const STORE_MUTABLE_SETTINGS_KEYS = [
  'name',
  'slug',
  'description',
  'sector',
  'logoUrl',
  'bannerUrl',
  'whatsappNumber',
  'callNumber',
  'city',
  'neighborhood',
  'addressDetails',
  'floozNumber',
  'mixxNumber',
  'socialLinks',
  'businessHours',
  'freeDeliveryThresholdXOF',
  'promoCodes',
  'deliverySettings',
  'isActive',
  'updatedAt'
] as const;

export interface StoreSettingsUpdatePayload {
  [key: string]: unknown;
  name: string;
  slug: string;
  description: string;
  sector: StoreSector;
  logoUrl: string;
  bannerUrl: string;
  whatsappNumber: string;
  callNumber: string;
  city: string;
  neighborhood: string;
  addressDetails: string;
  floozNumber: string;
  mixxNumber: string;
  socialLinks: StoreSocialLinks;
  businessHours: StoreBusinessHours;
  freeDeliveryThresholdXOF: number;
  promoCodes: StorePromoCode[];
  deliverySettings: StoreDeliverySettings;
  isActive: boolean;
  updatedAt: string;
}

const SOCIAL_ALLOWLIST: Record<keyof StoreSocialLinks, { hosts: string[]; label: string; example: string }> = {
  facebook: {
    hosts: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'],
    label: 'Facebook',
    example: 'https://www.facebook.com/votre-page'
  },
  instagram: {
    hosts: ['instagram.com', 'www.instagram.com'],
    label: 'Instagram',
    example: 'https://www.instagram.com/votre-compte'
  },
  tiktok: {
    hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'],
    label: 'TikTok',
    example: 'https://www.tiktok.com/@votre-compte'
  }
};

export function sanitizeStoreSocialLinks(raw: unknown): StoreSocialLinks {
  if (!raw || typeof raw !== 'object') return {};
  const input = raw as Record<string, unknown>;
  const cleaned: StoreSocialLinks = {};
  for (const key of ['facebook', 'instagram', 'tiktok'] as const) {
    const val = String(input[key] ?? '')
      .replace(/[\r\n]+/g, '')
      .trim();
    if (!val) continue;
    const rule = SOCIAL_ALLOWLIST[key];
    if (val.length > 300) {
      throw new Error(`Lien ${rule.label} trop long (≤ 300 caractères).`);
    }
    let parsed: URL;
    try {
      parsed = new URL(val);
    } catch {
      throw new Error(`Lien ${rule.label} invalide : utilisez ${rule.example}`);
    }
    if (
      parsed.protocol !== 'https:' ||
      !rule.hosts.includes(parsed.hostname.toLowerCase()) ||
      !parsed.pathname ||
      parsed.pathname === '/'
    ) {
      throw new Error(`Lien ${rule.label} invalide : utilisez ${rule.example}`);
    }
    cleaned[key] = parsed.toString();
  }
  return cleaned;
}

const VALID_TIMESTAMP_REGEX = /^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01]).*$/;

function sanitizeSingleLineString(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeImageUrlField(value: unknown, label: string): string {
  const cleaned = String(value ?? '')
    .replace(/[\r\n]+/g, '')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length > 1000 || !isValidPublicImageUrl(cleaned)) {
    throw new Error(
      `URL ${label} invalide : utilisez une adresse sécurisée https:// (≤ 1000 caractères) ou téléversez une image.`
    );
  }
  return cleaned;
}

export function sanitizeStoreSlug(slug: unknown): string {
  return String(slug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

/**
 * Génère un identifiant URL propre depuis le nom d'une boutique (avec retrait des accents).
 */
export function slugifyStoreName(name: string): string {
  return sanitizeStoreSlug(
    String(name ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  );
}

/**
 * Détecte si un commerçant a collé par erreur un lien complet (WhatsApp, Facebook, site web)
 * dans le champ d'identifiant court `/boutique/:slug`.
 */
export function isUrlLikeStoreSlug(raw: string): boolean {
  const lower = String(raw ?? '').trim().toLowerCase();
  if (!lower) return false;
  return (
    /^(https?:\/\/|https?chatwhatsapp|https?wame|www\.)/.test(lower) ||
    lower.includes('whatsapp.com') ||
    lower.includes('wa.me') ||
    lower.includes('facebook.com') ||
    lower.includes('instagram.com') ||
    lower.includes('tiktok.com') ||
    lower.includes('://')
  );
}

function sanitizeDeliveryZones(zones: unknown): DeliveryZone[] {
  if (!Array.isArray(zones)) return [];
  return zones.slice(0, 30).map((raw, idx) => {
    const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<DeliveryZone>;
    const rawFee = Number(item.feeXOF);
    const feeXOF = Number.isFinite(rawFee) && rawFee >= 0 ? Math.round(rawFee) : 0;
    return {
      id: sanitizeSingleLineString(item.id, 80) || `zone_${idx + 1}`,
      name: sanitizeSingleLineString(item.name, 120) || 'Livraison locale',
      feeXOF,
      estimatedTime: sanitizeSingleLineString(item.estimatedTime, 60) || '2h à 4h'
    };
  });
}

function sanitizeTimestamp(value: unknown, fallbackIso: string): string {
  const str = String(value ?? '').trim();
  if (str.length >= 10 && str.length <= 50 && VALID_TIMESTAMP_REGEX.test(str)) {
    return str;
  }
  return fallbackIso;
}

/**
 * Construit un patch partiel strictement conforme au schéma Firestore `stores/{storeId}`
 * pour `updateDoc`. N'inclut JAMAIS les champs immuables (`id`, `ownerId`, `ownerEmail`,
 * `subscription`, `metrics`, `createdAt`) ni d'éventuelles clés héritées de `localStorage`.
 */
export function buildStoreSettingsUpdatePayload(
  store: Store,
  nowIso: string = new Date().toISOString()
): StoreSettingsUpdatePayload {
  const sector: StoreSector = ALLOWED_STORE_SECTORS.has(store.sector) ? store.sector : 'autres';
  const cleanSlug = sanitizeStoreSlug(store.slug);
  if (cleanSlug.length < 2) {
    throw new Error('Identifiant URL de boutique invalide (minimum 2 caractères a-z, 0-9 ou -).');
  }

  const name = sanitizeSingleLineString(store.name, 100);
  if (name.length < 2) {
    throw new Error('Le nom de la boutique doit comporter au moins 2 caractères.');
  }

  const rawCity = sanitizeSingleLineString(store.city, 60);
  const city = rawCity.length >= 2 ? rawCity : 'Lomé';
  const neighborhood = sanitizeSingleLineString(store.neighborhood, 100);
  if (!neighborhood) {
    throw new Error('Veuillez indiquer le quartier ou secteur de la boutique.');
  }

  const whatsappNumber = sanitizeSingleLineString(store.whatsappNumber, 30);
  if (whatsappNumber.length < 8) {
    throw new Error('Numéro WhatsApp invalide (minimum 8 caractères).');
  }

  const logoUrl = sanitizeImageUrlField(store.logoUrl, 'du logo');
  const bannerUrl = sanitizeImageUrlField(store.bannerUrl, 'de la bannière');

  const rawDelivery = (store.deliverySettings || {}) as Partial<StoreDeliverySettings>;
  const deliverySettings: StoreDeliverySettings = {
    pickupEnabled: rawDelivery.pickupEnabled !== false,
    pickupAddress: sanitizeSingleLineString(rawDelivery.pickupAddress, 300) || 'Retrait en boutique',
    homeDeliveryEnabled: rawDelivery.homeDeliveryEnabled !== false,
    zones: sanitizeDeliveryZones(rawDelivery.zones)
  };

  const cleanBusinessHours = sanitizeBusinessHours(store.businessHours);
  const rawFreeThreshold = Number(store.freeDeliveryThresholdXOF || 0);
  const freeDeliveryThresholdXOF =
    Number.isFinite(rawFreeThreshold) && rawFreeThreshold > 0
      ? Math.min(50_000_000, Math.round(rawFreeThreshold))
      : 0;
  const promoCodes = sanitizePromoCodes(store.promoCodes);

  return {
    name,
    slug: cleanSlug,
    description: String(store.description ?? '').trim().slice(0, 1000),
    sector,
    logoUrl,
    bannerUrl,
    whatsappNumber,
    callNumber: sanitizeSingleLineString(store.callNumber, 30),
    city,
    neighborhood,
    addressDetails: sanitizeSingleLineString(store.addressDetails, 250),
    floozNumber: sanitizeSingleLineString(store.floozNumber, 30),
    mixxNumber: sanitizeSingleLineString(store.mixxNumber, 30),
    socialLinks: sanitizeStoreSocialLinks(store.socialLinks),
    businessHours: cleanBusinessHours ?? DEFAULT_BUSINESS_HOURS,
    freeDeliveryThresholdXOF,
    promoCodes,
    deliverySettings,
    isActive: Boolean(store.isActive),
    updatedAt: sanitizeTimestamp(nowIso, new Date().toISOString())
  };
}

function extractRawErrorText(err: unknown): { code: string; message: string } {
  let code = '';
  let message = '';

  if (err && typeof err === 'object') {
    if ('code' in err && typeof (err as { code?: unknown }).code === 'string') {
      code = String((err as { code: string }).code).toLowerCase();
    }
    if ('message' in err && typeof (err as { message?: unknown }).message === 'string') {
      message = String((err as { message: string }).message);
    }
  } else if (typeof err === 'string') {
    message = err;
  }

  // Décode l'enveloppe JSON émise par handleFirestoreError sans jamais exposer authInfo/PII
  const trimmed = message.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown; code?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        message = parsed.error;
      }
      if (!code && typeof parsed.code === 'string') {
        code = parsed.code.toLowerCase();
      }
    } catch {
      // Conserver le message brut pour classification uniquement
    }
  }

  return { code, message };
}

/**
 * Transforme une erreur Firestore brute en message utilisateur clair en français,
 * sans jamais exposer d'email, d'UID, de jeton ou de chemin interne sensible.
 */
export function formatStoreSaveFirestoreError(
  err: unknown,
  options: { isUpdate: boolean }
): string {
  const { code, message } = extractRawErrorText(err);
  const combined = `${code} ${message}`.toLowerCase();

  // Préserver les erreurs de validation locales déjà formulées en français
  if (
    message.startsWith('URL ') ||
    message.startsWith('Lien ') ||
    message.startsWith('Le nom de la boutique') ||
    message.startsWith('Identifiant URL') ||
    message.startsWith('Numéro WhatsApp') ||
    message.startsWith('Veuillez indiquer')
  ) {
    return message;
  }

  if (combined.includes('quota exceeded') || combined.includes('resource-exhausted')) {
    return 'Quota quotidien Firestore temporairement atteint. Réessayez plus tard dans la journée [quota-exceeded].';
  }

  if (
    combined.includes('not-found') ||
    combined.includes('no document to update') ||
    combined.includes('document not found')
  ) {
    return 'Cette boutique est introuvable sur Firestore (elle existe peut-être uniquement en aperçu local). Actualisez la page ou créez la boutique [not-found].';
  }

  if (combined.includes('already-exists') || combined.includes('document already exists')) {
    return 'Ce lien de boutique est déjà utilisé par un autre commerçant. Choisissez un autre identifiant [already-exists].';
  }

  if (
    combined.includes('unauthenticated') ||
    combined.includes('token') && combined.includes('expired')
  ) {
    return 'Votre session de connexion a expiré. Reconnectez-vous puis enregistrez à nouveau [unauthenticated].';
  }

  if (
    combined.includes('permission-denied') ||
    combined.includes('missing or insufficient permissions')
  ) {
    if (options.isUpdate) {
      return 'Enregistrement refusé par les règles de sécurité Firestore : vérifiez que vous êtes connecté avec le compte propriétaire de cette boutique et que tous les champs (logo, bannière, adresse, zones) respectent le format autorisé [permission-denied].';
    }
    return 'Création refusée par Firestore : vérifiez que le lien est unique et que votre compte vendeur est bien synchronisé [permission-denied].';
  }

  if (
    combined.includes('unavailable') ||
    combined.includes('client is offline') ||
    combined.includes('offline') ||
    combined.includes('deadline-exceeded') ||
    combined.includes('network')
  ) {
    return 'Connexion à Firestore interrompue. Vos visuels importés sont conservés : vérifiez votre connexion internet et réessayez [unavailable].';
  }

  if (
    combined.includes('invalid-argument') ||
    combined.includes('unsupported field value') ||
    combined.includes('invalid data')
  ) {
    return 'Un champ de la boutique contient une valeur non valide. Vérifiez les informations saisies et réessayez [invalid-argument].';
  }

  return 'Impossible d’enregistrer la boutique sur Firestore pour le moment. Vos visuels importés restent dans le formulaire : réessayez dans quelques secondes [write-error].';
}
