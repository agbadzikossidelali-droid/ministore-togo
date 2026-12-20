import type { Store } from '../types';
import { DEMO_SHOWCASE_STORE_IDS } from './togoData';

export type StoreQualityIssueCode =
  | 'test_name'
  | 'missing_logo'
  | 'short_description'
  | 'invalid_whatsapp';

export interface StoreQualityIssue {
  code: StoreQualityIssueCode;
  label: string;
  severity: 'warn' | 'critical';
}

export interface StoreQualityReport {
  issues: StoreQualityIssue[];
  needsCleanup: boolean;
  isComplete: boolean;
  isTestLike: boolean;
  priorityScore: number;
}

const TEST_PATTERN = /\b(test|tests|tester|essai|essais|demo|démo|sample|exemple|azerty|qwerty|temp|brouillon)\b/i;

function countPhoneDigits(value: string): number {
  return (value || '').replace(/\D/g, '').length;
}

export function auditStoreQuality(store: Store): StoreQualityReport {
  const issues: StoreQualityIssue[] = [];
  const isShowcaseDemo = DEMO_SHOWCASE_STORE_IDS.has(store.id);
  const nameAndSlug = `${store.name || ''} ${store.slug || ''}`;
  const isTestLike = !isShowcaseDemo && TEST_PATTERN.test(nameAndSlug);
  const missingLogo = !(store.logoUrl || '').trim();
  const shortDescription = (store.description || '').trim().length < 24;
  const invalidWhatsapp = countPhoneDigits(store.whatsappNumber) < 8;

  if (isTestLike) {
    issues.push({
      code: 'test_name',
      label: 'Nom de test suspect',
      severity: 'critical'
    });
  }
  if (invalidWhatsapp) {
    issues.push({
      code: 'invalid_whatsapp',
      label: 'WhatsApp incomplet',
      severity: 'critical'
    });
  }
  if (missingLogo) {
    issues.push({
      code: 'missing_logo',
      label: 'Logo manquant',
      severity: 'warn'
    });
  }
  if (shortDescription) {
    issues.push({
      code: 'short_description',
      label: 'Description courte',
      severity: 'warn'
    });
  }

  const needsCleanup = isTestLike || invalidWhatsapp || (missingLogo && shortDescription);
  const isComplete = issues.length === 0;

  // Deterministic ranking boost for homepage directory (higher = more polished)
  let priorityScore = 0;
  if (!isTestLike) priorityScore += 40;
  if (!invalidWhatsapp) priorityScore += 20;
  if (!missingLogo) priorityScore += 15;
  if (!shortDescription) priorityScore += 15;
  if ((store.bannerUrl || '').trim()) priorityScore += 5;
  if (store.metrics.totalOrders > 0) priorityScore += 5;

  return {
    issues,
    needsCleanup,
    isComplete,
    isTestLike,
    priorityScore
  };
}
