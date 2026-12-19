import {
  getPlanConfig,
  SUBSCRIPTION_PLANS,
  TRIAL_DURATION_MS,
  type BillingPeriod,
  type PaidSubscriptionPlan
} from '../config/pricingPlans.ts';
import type {
  StoreSubscription,
  SubscriptionPlan,
  SubscriptionStatus
} from '../types/index.ts';

export interface EffectiveSubscriptionState {
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  rawPlan: SubscriptionPlan;
  rawStatus: SubscriptionStatus;
  isExpired: boolean;
  isTrialActive: boolean;
  isPendingVerification: boolean;
  daysRemaining: number | null;
  expiresAt?: string;
  maxProducts: number;
  maxImagesPerProduct: number;
  csvExportEnabled: boolean;
  verifiedBadge: boolean;
  priorityListing: boolean;
  monthlyPriceXOF: number;
  yearlyPriceXOF: number;
}

function parseDateMs(iso?: string): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Calcule de manière déterministe l'état réel et les droits d'une boutique à l'instant `nowMs`.
 * - Un essai gratuit (`trial`) expiré bascule automatiquement vers les limites du forfait Gratuit (10 produits).
 * - Un abonnement payant (`starter` / `business`) expiré bascule automatiquement vers les limites du forfait Gratuit (10 produits).
 * - Un paiement en attente (`pending_verification`) n'octroie JAMAIS le nouveau forfait payant avant validation admin.
 */
export function resolveEffectiveSubscription(
  subscription?: Partial<StoreSubscription> | null,
  nowMs: number = Date.now(),
  storeCreatedAt?: string
): EffectiveSubscriptionState {
  const normalizedPlan =
    typeof subscription?.plan === 'string' ? subscription.plan.trim().toLowerCase() : '';
  const rawPlan: SubscriptionPlan =
    normalizedPlan === 'business' || normalizedPlan === 'starter'
      ? normalizedPlan
      : 'free';

  const normalizedStatus =
    typeof subscription?.status === 'string' ? subscription.status.trim().toLowerCase() : '';
  const rawStatus: SubscriptionStatus =
    normalizedStatus === 'trial' ||
    normalizedStatus === 'expired' ||
    normalizedStatus === 'pending_verification'
      ? normalizedStatus
      : 'active';

  const trialEndMs = parseDateMs(subscription?.trialEndDate);
  const periodEndMs = parseDateMs(subscription?.currentPeriodEnd);
  const createdAtMs = parseDateMs(storeCreatedAt);

  // Déterminer la date d'échéance applicable
  let expiryMs: number | null = null;
  if (rawStatus === 'trial') {
    const rawTrialExpiry =
      trialEndMs ?? periodEndMs ?? (createdAtMs !== null ? createdAtMs + TRIAL_DURATION_MS : null);
    if (rawPlan === 'free' && createdAtMs !== null && rawTrialExpiry !== null) {
      expiryMs = Math.min(rawTrialExpiry, createdAtMs + TRIAL_DURATION_MS);
    } else {
      expiryMs = rawTrialExpiry;
    }
  } else if (rawPlan !== 'free') {
    expiryMs = periodEndMs ?? trialEndMs;
  }

  const isPendingVerification = rawStatus === 'pending_verification';

  // Vérification stricte de l'expiration (fail-closed si un essai est dépourvu de toute date valide)
  const hasTimestampExpired = expiryMs !== null && expiryMs <= nowMs;
  const isMissingTrialTimestamp = rawStatus === 'trial' && expiryMs === null;
  const isExplicitlyExpired = rawStatus === 'expired';
  const isExpired =
    isExplicitlyExpired ||
    isMissingTrialTimestamp ||
    (rawStatus === 'trial' && hasTimestampExpired) ||
    (rawPlan !== 'free' && hasTimestampExpired);

  // En attente de vérification : conserver uniquement les droits déjà acquis et non expirés
  let effectivePlan: SubscriptionPlan = rawPlan;
  let effectiveStatus: SubscriptionStatus = rawStatus;

  if (isExpired) {
    effectivePlan = 'free';
    effectiveStatus = 'expired';
  } else if (isPendingVerification) {
    // Un plan gratuit ou expiré reste limité à Gratuit tant que l'admin n'a pas validé le paiement
    if (rawPlan === 'free' || (periodEndMs !== null && periodEndMs <= nowMs && (trialEndMs === null || trialEndMs <= nowMs))) {
      effectivePlan = 'free';
    }
    effectiveStatus = 'pending_verification';
  }

  const planCfg = getPlanConfig(effectivePlan);
  const daysRemaining =
    expiryMs !== null && expiryMs > nowMs
      ? Math.max(0, Math.ceil((expiryMs - nowMs) / 86_400_000))
      : expiryMs !== null && expiryMs <= nowMs
      ? 0
      : null;

  return {
    plan: effectivePlan,
    status: effectiveStatus,
    rawPlan,
    rawStatus,
    isExpired,
    isTrialActive: effectiveStatus === 'trial' && !isExpired,
    isPendingVerification,
    daysRemaining,
    expiresAt: expiryMs !== null ? new Date(expiryMs).toISOString() : undefined,
    maxProducts: planCfg.maxProducts,
    maxImagesPerProduct: planCfg.maxImagesPerProduct,
    csvExportEnabled: planCfg.csvExportEnabled,
    verifiedBadge: planCfg.verifiedBadge,
    priorityListing: planCfg.priorityListing,
    monthlyPriceXOF: planCfg.monthlyPriceXOF,
    yearlyPriceXOF: planCfg.yearlyPriceXOF
  };
}

/**
 * Construit l'abonnement initial d'une nouvelle boutique (essai gratuit 30 jours, compatible firestore.rules).
 */
export function buildInitialTrialSubscription(nowMs: number = Date.now()): StoreSubscription {
  const trialEndIso = new Date(nowMs + TRIAL_DURATION_MS).toISOString();
  const freeCfg = SUBSCRIPTION_PLANS.free;
  return {
    plan: 'free',
    status: 'trial',
    paymentStatus: 'free',
    trialEndDate: trialEndIso,
    currentPeriodEnd: trialEndIso,
    maxProducts: freeCfg.maxProducts,
    monthlyPriceXOF: freeCfg.monthlyPriceXOF,
    yearlyPriceXOF: freeCfg.yearlyPriceXOF
  };
}

/**
 * Construit l'abonnement Pilote 30 jours (Starter offert par le Super-Admin).
 */
export function buildPilotTrialSubscription(nowMs: number = Date.now()): StoreSubscription {
  const trialEndIso = new Date(nowMs + TRIAL_DURATION_MS).toISOString();
  const starterCfg = SUBSCRIPTION_PLANS.starter;
  return {
    plan: 'starter',
    status: 'trial',
    paymentStatus: 'free',
    trialEndDate: trialEndIso,
    currentPeriodEnd: trialEndIso,
    maxProducts: starterCfg.maxProducts,
    monthlyPriceXOF: starterCfg.monthlyPriceXOF,
    yearlyPriceXOF: starterCfg.yearlyPriceXOF
  };
}

/**
 * Construit l'abonnement Gratuit (fallback après fin d'essai ou expiration).
 */
export function buildFreeSubscription(expired: boolean = false): StoreSubscription {
  const freeCfg = SUBSCRIPTION_PLANS.free;
  return {
    plan: 'free',
    status: expired ? 'expired' : 'active',
    paymentStatus: 'free',
    maxProducts: freeCfg.maxProducts,
    monthlyPriceXOF: freeCfg.monthlyPriceXOF,
    yearlyPriceXOF: freeCfg.yearlyPriceXOF
  };
}

/**
 * Calcule le nouvel abonnement lors d'une approbation de paiement.
 * Préserve les jours restants si le commerçant renouvelle le même forfait avant expiration.
 */
export function buildActivatedPaidSubscription(
  plan: PaidSubscriptionPlan,
  period: BillingPeriod,
  existingSubscription?: Partial<StoreSubscription>,
  nowMs: number = Date.now()
): StoreSubscription {
  const cfg = SUBSCRIPTION_PLANS[plan];
  const existingPeriodEndMs = parseDateMs(existingSubscription?.currentPeriodEnd);

  const canExtendExistingPeriod =
    existingSubscription?.plan === plan &&
    existingSubscription?.status !== 'trial' &&
    existingPeriodEndMs !== null &&
    existingPeriodEndMs > nowMs;

  const baseDate = new Date(canExtendExistingPeriod ? existingPeriodEndMs! : nowMs);
  if (period === 'yearly') {
    baseDate.setUTCFullYear(baseDate.getUTCFullYear() + 1);
  } else {
    baseDate.setUTCMonth(baseDate.getUTCMonth() + 1);
  }

  return {
    plan,
    status: 'active',
    billingCycle: period,
    paymentStatus: 'paid',
    currentPeriodEnd: baseDate.toISOString(),
    ...(existingSubscription?.trialEndDate ? { trialEndDate: existingSubscription.trialEndDate } : {}),
    maxProducts: cfg.maxProducts,
    monthlyPriceXOF: cfg.monthlyPriceXOF,
    yearlyPriceXOF: cfg.yearlyPriceXOF
  };
}

/**
 * Restaure proprement l'état d'une boutique après le rejet d'un paiement en attente.
 */
export function resolveSubscriptionAfterPaymentRejection(
  existingSubscription?: Partial<StoreSubscription>,
  nowMs: number = Date.now()
): StoreSubscription {
  if (!existingSubscription) {
    return buildFreeSubscription(false);
  }

  const periodEndMs = parseDateMs(existingSubscription.currentPeriodEnd);
  const trialEndMs = parseDateMs(existingSubscription.trialEndDate);
  const existingPlan: SubscriptionPlan =
    existingSubscription.plan === 'starter' || existingSubscription.plan === 'business'
      ? existingSubscription.plan
      : 'free';

  if (existingPlan === 'free') {
    if (trialEndMs !== null && trialEndMs > nowMs) {
      return {
        ...buildFreeSubscription(false),
        status: 'trial',
        trialEndDate: new Date(trialEndMs).toISOString(),
        currentPeriodEnd: new Date(trialEndMs).toISOString()
      };
    }
    if (trialEndMs !== null && trialEndMs <= nowMs) {
      return buildFreeSubscription(true);
    }
    return buildFreeSubscription(false);
  }

  // Forfait payant existant : vérifier s'il est encore valide
  if (periodEndMs !== null && periodEndMs > nowMs) {
    const cfg = getPlanConfig(existingPlan);
    const wasPilotTrial = trialEndMs !== null && periodEndMs === trialEndMs;
    return {
      plan: existingPlan,
      status: wasPilotTrial ? 'trial' : 'active',
      billingCycle: existingSubscription.billingCycle,
      paymentStatus: wasPilotTrial ? 'free' : 'paid',
      currentPeriodEnd: new Date(periodEndMs).toISOString(),
      ...(existingSubscription.trialEndDate ? { trialEndDate: existingSubscription.trialEndDate } : {}),
      maxProducts: cfg.maxProducts,
      monthlyPriceXOF: cfg.monthlyPriceXOF,
      yearlyPriceXOF: cfg.yearlyPriceXOF
    };
  }

  return buildFreeSubscription(true);
}
