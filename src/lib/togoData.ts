import { SUBSCRIPTION_PLANS } from '../config/pricingPlans';
import { MINISTORE_PAYMENT_CONFIG } from '../config/paymentConfig';
import { StoreSector } from '../types';

export const MINISTORE_LOGO_URL = '/assets/ministore-logo.png';
export const DEFAULT_STORE_BANNER_URL = '/assets/showcase/showcase-wax-fashion.jpg';
export const DEFAULT_PRODUCT_IMAGE_URL = '/assets/showcase/prod-wax-dress.jpg';

export const DEMO_SHOWCASE_STORE_IDS = new Set([
  'store_lome_glamour',
  'store_kegue_tech',
  'store_bio_terroir'
]);

export const TOGO_CITIES = [
  'Lomé',
  'Kara',
  'Sokodé',
  'Kpalimé',
  'Atakpamé',
  'Dapaong',
  'Tsévié',
  'Aného',
  'Notsé',
  'Bassar',
  'Mango',
  'Tabligbo'
] as const;

export const LOME_NEIGHBORHOODS = [
  'Tokoin Ramco',
  'Tokoin Hôpital',
  'Tokoin Wuiti',
  'Agoè Assiyéyé',
  'Agoè Cacavéli',
  'Agoè Minamadou',
  'Agoè Deux Lions',
  'Bè Kpota',
  'Bè Plage',
  'Bè Ahligo',
  'Hédzranawoé (Marché)',
  'Adidogomé Douane',
  'Adidogomé Assiyéyé',
  'Nukafu',
  'Nyékonakpoè',
  'Déckon (Centre-ville)',
  'Grand Marché (Assigamé)',
  'Kégué (Stade)',
  'Agbalépédogan',
  'Baguida',
  'Totsi',
  'Attiégou',
  'Avépozo',
  'Amoutivé'
] as const;

export const SECTORS_LIST: { id: StoreSector; label: string; icon: string; description: string }[] = [
  { id: 'vetements', label: 'Vêtements & Mode', icon: 'Shirt', description: 'Robes, wax, costumes, t-shirts, tenues traditionnelles' },
  { id: 'chaussures', label: 'Chaussures & Baskets', icon: 'Footprints', description: 'Sneakers, sandales, talons, souliers' },
  { id: 'sacs', label: 'Sacs & Maroquinerie', icon: 'Briefcase', description: 'Sacs à main, sacs à dos, valises, portefeuilles' },
  { id: 'cosmetiques', label: 'Beauté & Cosmétiques', icon: 'Sparkles', description: 'Soins corporels, parfums, maquillage, mèches' },
  { id: 'electronique', label: 'Téléphones & Électronique', icon: 'Smartphone', description: 'Smartphones, écouteurs, accessoires, PC' },
  { id: 'alimentation', label: 'Alimentation & Épicerie', icon: 'Utensils', description: 'Produits locaux, snacks, jus naturels, épices' },
  { id: 'maison', label: 'Maison & Décoration', icon: 'Home', description: 'Meubles, ustensiles de cuisine, literie' },
  { id: 'materiaux', label: 'Bricolage & Matériaux', icon: 'Hammer', description: 'Quincaillerie, outillage, petits équipements' },
  { id: 'autres', label: 'Autres Marchandises', icon: 'Package', description: 'Articles divers et artisanat togolais' }
];

export const PRICING_PLANS = SUBSCRIPTION_PLANS;

export const MOBILE_MONEY_CONFIG = {
  moov: {
    name: MINISTORE_PAYMENT_CONFIG.moov.name,
    brandColor: MINISTORE_PAYMENT_CONFIG.moov.brandColor,
    ussdCode: MINISTORE_PAYMENT_CONFIG.moov.ussdCode,
    description: 'Composez *155# > Transfert d’argent > Vers Moov Money Togo',
    officialMerchantNumber: MINISTORE_PAYMENT_CONFIG.moov.phoneFormatted,
    phoneRaw: MINISTORE_PAYMENT_CONFIG.moov.phoneRaw,
    recipientName: MINISTORE_PAYMENT_CONFIG.moov.recipientName
  },
  yas: {
    name: MINISTORE_PAYMENT_CONFIG.yas.name,
    brandColor: MINISTORE_PAYMENT_CONFIG.yas.brandColor,
    ussdCode: MINISTORE_PAYMENT_CONFIG.yas.ussdCode,
    description: 'Composez *145# > Transfert d’argent > Vers Togocom / Mixx',
    officialMerchantNumber: MINISTORE_PAYMENT_CONFIG.yas.phoneFormatted,
    phoneRaw: MINISTORE_PAYMENT_CONFIG.yas.phoneRaw,
    recipientName: MINISTORE_PAYMENT_CONFIG.yas.recipientName
  }
};

/**
 * Valide et nettoie un numéro de téléphone togolais.
 * Les préfixes valides au Togo :
 * Togocom / Yas : 90, 91, 92, 93, 70, 71, 72, 79
 * Moov Africa : 96, 97, 98, 99, 79...
 */
export function validateTogolesePhone(phone: string): { isValid: boolean; cleaned: string } {
  const digitsOnly = phone.replace(/\D/g, '');
  let nationalNumber = digitsOnly;
  if (digitsOnly.startsWith('228') && digitsOnly.length === 11) {
    nationalNumber = digitsOnly.slice(3);
  }
  const isValid = nationalNumber.length === 8 && /^[79]\d{7}$/.test(nationalNumber);
  const formatted = isValid ? `+228 ${nationalNumber.slice(0, 2)} ${nationalNumber.slice(2, 4)} ${nationalNumber.slice(4, 6)} ${nationalNumber.slice(6, 8)}` : phone;
  return {
    isValid,
    cleaned: formatted
  };
}

export function formatXOF(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 0
  }).format(safeAmount)} FCFA`;
}
