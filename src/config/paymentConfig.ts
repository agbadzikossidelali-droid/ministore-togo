/**
 * Configuration centralisée des paiements d'abonnements MINISTORE Togo.
 *
 * Modifiez ces coordonnées à tout moment pour changer les numéros de réception
 * Moov Money (Flooz) et Yas (Mixx) sans toucher à la logique métier.
 */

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

