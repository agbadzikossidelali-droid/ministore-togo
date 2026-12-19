import type { SubscriptionPlan } from '../types/index.ts';

export type PaidSubscriptionPlan = 'starter' | 'business';
export type BillingPeriod = 'monthly' | 'yearly';

export interface PlanDefinition {
  id: SubscriptionPlan;
  name: string;
  tagline: string;
  monthlyPriceXOF: number;
  yearlyPriceXOF: number;
  maxProducts: number;
  maxImagesPerProduct: number;
  csvExportEnabled: boolean;
  verifiedBadge: boolean;
  priorityListing: boolean;
  recommended?: boolean;
  badgeText?: string;
  features: string[];
}

export const TRIAL_DURATION_DAYS = 30;
export const TRIAL_DURATION_MS = TRIAL_DURATION_DAYS * 86_400_000;

/**
 * Source de vérité commerciale unique (Frontend + Backend Node.js).
 * Toute tarification, limite de produits et capacité d'abonnement doit lire cet objet.
 */
export const SUBSCRIPTION_PLANS: Record<SubscriptionPlan, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Gratuit',
    tagline: 'Pour tester et lancer sa première boutique au Togo',
    monthlyPriceXOF: 0,
    yearlyPriceXOF: 0,
    maxProducts: 10,
    maxImagesPerProduct: 2,
    csvExportEnabled: false,
    verifiedBadge: false,
    priorityListing: false,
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
    id: 'starter',
    name: 'Starter',
    tagline: 'Pour les commerçants actifs qui veulent développer leurs ventes',
    monthlyPriceXOF: 1500,
    yearlyPriceXOF: 15000, // 2 mois offerts
    maxProducts: 50,
    maxImagesPerProduct: 5,
    csvExportEnabled: false,
    verifiedBadge: true,
    priorityListing: false,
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
    id: 'business',
    name: 'Business Pro',
    tagline: 'Pour les boutiques établies, grossistes et marques togolaises',
    monthlyPriceXOF: 3000,
    yearlyPriceXOF: 30000, // 2 mois offerts
    maxProducts: 1000, // Illimité pratique
    maxImagesPerProduct: 8,
    csvExportEnabled: true,
    verifiedBadge: true,
    priorityListing: true,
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

export function isPaidPlan(plan: string): plan is PaidSubscriptionPlan {
  return plan === 'starter' || plan === 'business';
}

export function getPlanConfig(plan: SubscriptionPlan | string | undefined): PlanDefinition {
  if (plan === 'starter') return SUBSCRIPTION_PLANS.starter;
  if (plan === 'business') return SUBSCRIPTION_PLANS.business;
  return SUBSCRIPTION_PLANS.free;
}

export function getPlanAmountXOF(plan: PaidSubscriptionPlan, period: BillingPeriod): number {
  const cfg = SUBSCRIPTION_PLANS[plan];
  return period === 'yearly' ? cfg.yearlyPriceXOF : cfg.monthlyPriceXOF;
}
