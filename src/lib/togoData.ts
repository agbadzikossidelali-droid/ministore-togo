import { StoreSector, SubscriptionPlan } from '../types';

export const MINISTORE_LOGO_URL = '/assets/aistudio/Logo_e-commerce_MiniStore_Togo_9b08be8e.png';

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

export const PRICING_PLANS: Record<
  SubscriptionPlan,
  {
    name: string;
    tagline: string;
    monthlyPriceXOF: number;
    yearlyPriceXOF: number;
    maxProducts: number;
    features: string[];
    recommended?: boolean;
    badgeText?: string;
  }
> = {
  free: {
    name: 'Gratuit',
    tagline: 'Pour tester et lancer sa première boutique au Togo',
    monthlyPriceXOF: 0,
    yearlyPriceXOF: 0,
    maxProducts: 10,
    features: [
      'Jusqu’à 10 produits publiés',
      'URL boutique publique personnalisée',
      'Commandes internes & redirection WhatsApp',
      'Gestion automatique des stocks',
      'Retrait boutique et livraison Togo',
      'Support standard communautaire',
      '0% de commission sur vos ventes'
    ]
  },
  starter: {
    name: 'Starter',
    tagline: 'Pour les commerçants actifs qui veulent développer leurs ventes',
    monthlyPriceXOF: 1500,
    yearlyPriceXOF: 15000, // 2 mois offerts
    maxProducts: 50,
    recommended: true,
    badgeText: 'Populaire au Togo',
    features: [
      'Jusqu’à 50 produits publiés',
      'Variantes illimitées (tailles, couleurs, pointures)',
      'Jusqu’à 5 photos par produit',
      'QR Code haute définition prêt pour impression',
      'Statistiques des vues et des commandes',
      'Badge Commerçant Vérifié sur votre vitrine',
      'Support WhatsApp dédié en direct',
      '0% de commission sur vos ventes'
    ]
  },
  business: {
    name: 'Business Pro',
    tagline: 'Pour les boutiques établies, grossistes et marques togolaises',
    monthlyPriceXOF: 3000,
    yearlyPriceXOF: 30000, // 2 mois offerts
    maxProducts: 1000, // Illimité pratique
    badgeText: 'Puissance maximale',
    features: [
      'Produits illimités (jusqu’à 1 000 articles)',
      'Export des commandes en Excel / CSV',
      'Jusqu’à 8 photos HD par article',
      'Mise en avant prioritaire sur MINISTORE',
      'Badge Officiel "Boutique Certifiée Pro"',
      'Gestion multi-zones de livraison Togo avancée',
      'Accès prioritaire aux nouveautés',
      'Assistance VIP WhatsApp 7j/7'
    ]
  }
};

import { MINISTORE_PAYMENT_CONFIG } from '../config/paymentConfig';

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
  return new Intl.NumberFormat('fr-TG', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0
  }).format(amount).replace('XOF', 'FCFA');
}
