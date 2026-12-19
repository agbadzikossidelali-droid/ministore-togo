import {
  getPlanAmountXOF,
  isPaidPlan,
  type BillingPeriod,
  type PaidSubscriptionPlan
} from '../config/pricingPlans.ts';
import { MINISTORE_PAYMENT_CONFIG } from '../config/paymentConfig.ts';
import type { PaymentProvider, SubscriptionPayment } from '../types/index.ts';

export const ALLOWED_TRANSACTION_REF_REGEX = /^[A-Z0-9._-]{4,80}$/;

/**
 * Normalise une référence SMS Flooz/Mixx afin d'éviter les contournements
 * par espaces, casse différente ou séparateurs multiples.
 */
export function normalizeTransactionReference(rawRef: string): string {
  return String(rawRef || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

/**
 * Normalise et valide un numéro togolais (8 chiffres, +228).
 */
export function isValidTogoPhoneStrict(phone: string): { valid: boolean; cleaned: string } {
  const digitsOnly = String(phone || '').replace(/\D/g, '');
  const national = digitsOnly.startsWith('228') && digitsOnly.length === 11
    ? digitsOnly.slice(3)
    : digitsOnly;
  const valid = national.length === 8 && /^[79]\d{7}$/.test(national);
  const cleaned = valid
    ? `+228 ${national.slice(0, 2)} ${national.slice(2, 4)} ${national.slice(4, 6)} ${national.slice(6, 8)}`
    : '';
  return { valid, cleaned };
}

/**
 * Vérifie si une référence SMS normalisée a déjà été soumise ou validée.
 */
export function findDuplicateTransactionPayment(
  normalizedRef: string,
  existingPayments: Pick<SubscriptionPayment, 'id' | 'transactionReference' | 'status' | 'storeName'>[],
  excludePaymentId?: string
): Pick<SubscriptionPayment, 'id' | 'transactionReference' | 'status' | 'storeName'> | undefined {
  if (!normalizedRef) return undefined;
  return existingPayments.find((p) => {
    if (excludePaymentId && p.id === excludePaymentId) return false;
    if (p.status !== 'submitted' && p.status !== 'approved') return false;
    return normalizeTransactionReference(p.transactionReference) === normalizedRef;
  });
}

export interface ValidatedPaymentSubmission {
  plan: PaidSubscriptionPlan;
  period: BillingPeriod;
  amountXOF: number;
  provider: PaymentProvider;
  senderPhoneNumber: string;
  normalizedReference: string;
  recipientName: string;
}

/**
 * Valide intégralement une soumission de paiement Flooz / Yas Mixx
 * et force le tarif officiel canonique depuis `SUBSCRIPTION_PLANS`.
 */
export function validatePaymentSubmissionPayload(
  input: {
    plan?: string;
    period?: string;
    amountXOF?: number;
    provider?: string;
    senderPhoneNumber?: string;
    transactionReference?: string;
    screenshotProofUrl?: string;
    recipientName?: string;
  },
  existingPayments: Pick<SubscriptionPayment, 'id' | 'transactionReference' | 'status' | 'storeName'>[] = []
): ValidatedPaymentSubmission {
  if (!input.plan || !isPaidPlan(input.plan)) {
    throw new Error('Forfait invalide. Seuls les forfaits Starter et Business sont payables.');
  }

  if (input.period !== 'monthly' && input.period !== 'yearly') {
    throw new Error('Période de facturation invalide (mensuel ou annuel attendu).');
  }

  if (input.provider !== 'moov_flooz' && input.provider !== 'yas_mixx') {
    throw new Error('Opérateur Mobile Money non pris en charge (Moov Flooz ou Yas Mixx uniquement).');
  }

  if (
    input.recipientName &&
    input.recipientName.trim().toUpperCase() !== MINISTORE_PAYMENT_CONFIG.recipientName.toUpperCase()
  ) {
    throw new Error(`Le bénéficiaire officiel doit être ${MINISTORE_PAYMENT_CONFIG.recipientName}.`);
  }

  const canonicalAmountXOF = getPlanAmountXOF(input.plan, input.period);
  if (
    input.amountXOF !== undefined &&
    Number(input.amountXOF) !== canonicalAmountXOF
  ) {
    throw new Error(
      `Montant incorrect : le forfait ${input.plan.toUpperCase()} (${input.period}) coûte exactement ${canonicalAmountXOF} FCFA.`
    );
  }

  const phoneCheck = isValidTogoPhoneStrict(input.senderPhoneNumber || '');
  if (!phoneCheck.valid) {
    throw new Error('Numéro émetteur togolais invalide (8 chiffres attendus, ex: 90 12 34 56).');
  }

  const normalizedReference = normalizeTransactionReference(input.transactionReference || '');
  if (!ALLOWED_TRANSACTION_REF_REGEX.test(normalizedReference)) {
    throw new Error(
      'Référence SMS invalide. Utilisez 4 à 80 caractères alphanumériques sans espaces (ex: FLZ-97965138).'
    );
  }

  const duplicate = findDuplicateTransactionPayment(normalizedReference, existingPayments);
  if (duplicate) {
    const statusLabel = duplicate.status === 'approved' ? 'déjà validée' : 'déjà en cours de vérification';
    throw new Error(
      `Référence de transaction ${normalizedReference} refusée : cette référence SMS est ${statusLabel}.`
    );
  }

  if (input.screenshotProofUrl && input.screenshotProofUrl.length > 1000) {
    throw new Error('URL du justificatif trop longue (max 1000 caractères).');
  }

  return {
    plan: input.plan,
    period: input.period,
    amountXOF: canonicalAmountXOF,
    provider: input.provider,
    senderPhoneNumber: phoneCheck.cleaned,
    normalizedReference,
    recipientName: MINISTORE_PAYMENT_CONFIG.recipientName
  };
}
