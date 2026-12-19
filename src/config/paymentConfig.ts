/**
 * Configuration centralisée des paiements d'abonnements MINISTORE Togo.
 *
 * Phase pilote : les paiements d'abonnements sont DÉSACTIVÉS par défaut.
 * Pour réactiver ultérieurement, définir explicitement côté client
 * `VITE_ENABLE_SUBSCRIPTION_PAYMENTS=true` ET côté serveur `ENABLE_SUBSCRIPTION_PAYMENTS=true`.
 */

function readViteSubscriptionPaymentsFlag(): boolean {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env;
    return env?.VITE_ENABLE_SUBSCRIPTION_PAYMENTS === 'true';
  } catch {
    return false;
  }
}

export const SUBSCRIPTION_PAYMENTS_ENABLED = readViteSubscriptionPaymentsFlag();
export const PILOT_PAYMENTS_DISABLED = !SUBSCRIPTION_PAYMENTS_ENABLED;

export function readRuntimeSubscriptionPaymentsFlag(): boolean | null {
  try {
    const g = globalThis as { __MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__?: unknown };
    return typeof g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__ === 'boolean'
      ? g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__
      : null;
  } catch {
    return null;
  }
}

/**
 * Résout de manière fail-closed l'activation des abonnements payants.
 * Priorité : flag serveur runtime (`ENABLE_SUBSCRIPTION_PAYMENTS`) > injection synchrone
 * (`/api/firebase-public-config.js`) > variable build Vite (`VITE_ENABLE_SUBSCRIPTION_PAYMENTS`) > `false`.
 */
export function resolveSubscriptionPaymentsEnabled(serverFlag?: boolean | null): boolean {
  if (typeof serverFlag === 'boolean') {
    return serverFlag;
  }
  const runtimeFlag = readRuntimeSubscriptionPaymentsFlag();
  if (typeof runtimeFlag === 'boolean') {
    return runtimeFlag;
  }
  return SUBSCRIPTION_PAYMENTS_ENABLED;
}

export const PILOT_PAYMENTS_DISABLED_MESSAGE =
  'Les paiements d’abonnements sont temporairement désactivés pendant la phase pilote gratuite. Aucun transfert Mobile Money n’est requis.';

export interface MobileMoneyAccount {
  provider: 'moov_flooz' | 'yas_mixx';
  name: string;
  brandColor: string;
  ussdCode: string;
  phoneRaw: string; // Numéro brut togolais à 8 chiffres (pour la copie et transferts)
  phoneFormatted: string; // Format international avec indicatif (+228)
  phoneNational: string; // Format national espacé (ex: "97 96 51 38")
  recipientName: string;
  ussdSteps: string[];
}

export const MINISTORE_PAYMENT_CONFIG = {
  recipientName: 'MINISTORE TOGO',
  moov: {
    provider: 'moov_flooz' as const,
    name: 'Moov Money (Flooz)',
    brandColor: '#005CA9',
    ussdCode: '*155#',
    number: '97965138',
    phoneRaw: '97965138',
    phoneFormatted: '+228 97 96 51 38',
    phoneNational: '97 96 51 38',
    recipientName: 'MINISTORE TOGO',
    operatorName: 'Moov Africa Togo',
    ussdSteps: [
      'Tapez *155# sur votre téléphone',
      'Sélectionnez 1 (Transfert d’argent)',
      'Entrez le numéro Moov destinataire : 97965138',
      'Indiquez le montant exact de votre forfait (ex: 1 500 ou 3 000 FCFA)',
      'Validez avec votre code secret Flooz',
      'Copiez l’ID ou la référence reçue par SMS de Moov'
    ]
  },
  yas: {
    provider: 'yas_mixx' as const,
    name: 'Yas (Mixx by Togocom)',
    brandColor: '#F58220',
    ussdCode: '*145#',
    number: '71561850',
    phoneRaw: '71561850',
    phoneFormatted: '+228 71 56 18 50',
    phoneNational: '71 56 18 50',
    recipientName: 'MINISTORE TOGO',
    operatorName: 'Yas / Togocom',
    ussdSteps: [
      'Tapez *145# sur votre téléphone',
      'Sélectionnez 1 (Transfert d’argent)',
      'Entrez le numéro Yas / Togocom destinataire : 71561850',
      'Indiquez le montant exact de votre forfait (ex: 1 500 ou 3 000 FCFA)',
      'Validez avec votre code secret Mixx',
      'Copiez l’ID ou la référence reçue par SMS de Togocom'
    ]
  },
  // Aliases for convenience
  get moovFlooz() {
    return this.moov;
  },
  get yasMixx() {
    return this.yas;
  }
};

