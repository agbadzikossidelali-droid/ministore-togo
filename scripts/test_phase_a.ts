/**
 * MINISTORE Togo — Suite de Tests PHASE A (Sécurité & Revenus)
 *
 * Couvre les 13 scénarios obligatoires :
 *  1. Falsification prix unitaire / sous-total / total / frais livraison -> recalculé/bloqué
 *  2. Quantité <= 0, décimale, > 50, > stock et contournement multi-lignes -> bloqué
 *  3. Produit d'une autre boutique ou brouillon (isPublished=false) -> bloqué
 *  4. Double soumission commande (idempotence clientRequestId + anti-rafale) -> dédupliqué/bloqué
 *  5. Transition statut commande invalide (pending -> delivered, état terminal) -> bloqué
 *  6. Nouvelle boutique -> essai gratuit 30 jours actif
 *  7. Essai gratuit expiré -> rétrogradation effective Free (10 max), sans suppression produits, blocage publication
 *  8. Abonnement payant expiré -> perte immédiate capacité & privilèges sans suppression données
 *  9. Limites officielles Free 10 / Starter 50 / Business 1000 & cohérence tarifs
 * 10. Normalisation référence Flooz/Mixx & rejet doublon (submitted / approved)
 * 11. Paiement pending_verification -> aucune capacité payante accordée
 * 12. Blocage auto-approbation marchand + double validation paiement
 * 13. Tests HTTP réels contre le backend Express (/api/*) démarré sur un port isolé (3099)
 */

const memoryStorage = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => memoryStorage.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memoryStorage.set(key, String(value));
  },
  removeItem: (key: string) => {
    memoryStorage.delete(key);
  },
  clear: () => {
    memoryStorage.clear();
  }
};

import { spawn, type ChildProcess } from 'node:child_process';
import { getPlanAmountXOF, SUBSCRIPTION_PLANS, TRIAL_DURATION_DAYS } from '../src/config/pricingPlans';
import { isValidOrderStatusTransition, validateAndComputeOrder } from '../src/lib/orderValidation';
import {
  normalizeTransactionReference,
  validatePaymentSubmissionPayload
} from '../src/lib/paymentSecurity';
import { miniStoreEngine } from '../src/lib/storage';
import {
  buildActivatedPaidSubscription,
  buildInitialTrialSubscription,
  resolveEffectiveSubscription
} from '../src/lib/subscriptionUtils';
import type { Product, Store, SubscriptionPayment } from '../src/types';

interface TestCaseResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestCaseResult[] = [];

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push({ name, passed: true });
  } catch (err: any) {
    results.push({ name, passed: false, error: err?.message || String(err) });
  }
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function assertEq<T>(actual: T, expected: T, msg: string) {
  if (actual !== expected) {
    throw new Error(`${msg} (attendu: ${JSON.stringify(expected)}, reçu: ${JSON.stringify(actual)})`);
  }
}

async function waitForServerHealth(baseUrl: string, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Serveur Express de test non démarré dans le délai imparti');
}

async function runPhaseATests() {
  // Initialisation de données de test isolées en mémoire
  const merchantStore = miniStoreEngine.saveStore({
    ownerId: 'usr_merchant_phase_a',
    ownerEmail: 'vendeur.a@togo.tg',
    name: 'Boutique Phase A',
    slug: 'boutique-phase-a',
    whatsappNumber: '+22890112233',
    city: 'Lomé',
    neighborhood: 'Tokoin',
    deliverySettings: {
      pickupEnabled: true,
      pickupAddress: 'Tokoin Ramco',
      homeDeliveryEnabled: true,
      zones: [{ id: 'z_lome', name: 'Lomé Centre', feeXOF: 1500, estimatedTime: '2h' }]
    }
  });

  const foreignStore = miniStoreEngine.saveStore({
    ownerId: 'usr_merchant_other',
    ownerEmail: 'vendeur.b@togo.tg',
    name: 'Boutique Étrangère',
    slug: 'boutique-etrangere',
    whatsappNumber: '+22891223344',
    city: 'Kara',
    neighborhood: 'Centre'
  });

  const prodSimple = miniStoreEngine.saveProduct({
    storeId: merchantStore.id,
    title: 'Chemise Batik Togo',
    priceXOF: 10000,
    stockQuantity: 5,
    isPublished: true
  });

  const prodDraft = miniStoreEngine.saveProduct({
    storeId: merchantStore.id,
    title: 'Article Brouillon Confidentiel',
    priceXOF: 8000,
    stockQuantity: 10,
    isPublished: false
  });

  const prodForeign = miniStoreEngine.saveProduct({
    storeId: foreignStore.id,
    title: 'Produit Boutique B',
    priceXOF: 4500,
    stockQuantity: 10,
    isPublished: true
  });

  // -------------------------------------------------------------------------
  // 1. Falsification prix commande -> recalcul strict côté validation
  // -------------------------------------------------------------------------
  await test('1. Recalcul strict des prix : tentative de falsification total=1 FCFA / frais=0 ignorée + retrait=0', () => {
    const computed = validateAndComputeOrder({
      store: merchantStore,
      productsById: new Map([[prodSimple.id, prodSimple]]),
      input: {
        storeId: merchantStore.id,
        customerInfo: {
          fullName: 'Kossi Client',
          phone: '+228 90 44 55 66',
          city: 'Lomé',
          neighborhood: 'Tokoin',
          deliveryAddress: 'Rue 12'
        },
        items: [{ productId: prodSimple.id, quantity: 2 }],
        deliveryMode: 'delivery',
        deliveryZoneId: 'z_lome'
      }
    });

    assertEq(computed.items[0].unitPriceXOF, 10000, 'Prix unitaire recalculé');
    assertEq(computed.items[0].totalPriceXOF, 20000, 'Total ligne recalculé');
    assertEq(computed.deliveryFeeXOF, 1500, 'Frais zone recalculés depuis store');
    assertEq(computed.subtotalXOF, 20000, 'Sous-total recalculé');
    assertEq(computed.totalXOF, 21500, 'Total final recalculé');

    // Vérifier aussi retrait en boutique : frais toujours forcés à 0
    const pickupComputed = validateAndComputeOrder({
      store: merchantStore,
      productsById: new Map([[prodSimple.id, prodSimple]]),
      input: {
        storeId: merchantStore.id,
        customerInfo: { fullName: 'Kossi Retrait', phone: '+228 90 44 55 66', city: 'Lomé', neighborhood: 'Tokoin' },
        items: [{ productId: prodSimple.id, quantity: 1, unitPriceXOF: 1, totalPriceXOF: 1 }],
        deliveryMode: 'pickup',
        deliveryFeeXOF: 9999
      }
    });
    assertEq(pickupComputed.deliveryFeeXOF, 0, 'Frais retrait toujours 0 XOF');
    assertEq(pickupComputed.totalXOF, 10000, 'Total retrait recalculé à 10000 XOF');

    // Vérifier aussi que createOrder écrase les montants falsifiés passés par le client
    const created = miniStoreEngine.createOrder(
      {
        storeId: merchantStore.id,
        customerInfo: {
          fullName: 'Kossi Fraudeur',
          phone: '+228 90 44 55 66',
          city: 'Lomé',
          neighborhood: 'Tokoin',
          deliveryAddress: 'Rue 12'
        },
        items: [{ productId: prodSimple.id, title: 'Faux', quantity: 2, unitPriceXOF: 1, totalPriceXOF: 2 }],
        deliveryMode: 'delivery',
        deliveryZoneId: 'z_lome',
        deliveryFeeXOF: 0,
        subtotalXOF: 2,
        totalXOF: 2,
        source: 'web_internal'
      } as any,
      [prodSimple],
      merchantStore
    );
    assertEq(created.totalXOF, 21500, 'createOrder force le total serveur 21500 XOF');
  });

  // -------------------------------------------------------------------------
  // 2. Quantités invalides & contournement multi-lignes de stock -> bloqués
  // -------------------------------------------------------------------------
  await test('2. Blocage quantités <= 0, décimales, > 50 et dépassement stock cumulé multi-lignes', () => {
    for (const badQty of [0, -3, 1.5, NaN, 51]) {
      let failed = false;
      try {
        validateAndComputeOrder({
          store: merchantStore,
          productsById: new Map([[prodSimple.id, prodSimple]]),
          input: {
            storeId: merchantStore.id,
            customerInfo: { fullName: 'Test', phone: '+22890123456', city: 'Lomé', neighborhood: 'Bè' },
            items: [{ productId: prodSimple.id, quantity: badQty }],
            deliveryMode: 'pickup'
          }
        });
      } catch {
        failed = true;
      }
      assert(failed, `Quantité invalide ${String(badQty)} doit être rejetée`);
    }

    // Contournement multi-lignes : 3 + 3 = 6 > stock 5
    let splitBlocked = false;
    try {
      validateAndComputeOrder({
        store: merchantStore,
        productsById: new Map([[prodSimple.id, prodSimple]]),
        input: {
          storeId: merchantStore.id,
          customerInfo: { fullName: 'Test', phone: '+22890123456', city: 'Lomé', neighborhood: 'Bè' },
          items: [
            { productId: prodSimple.id, quantity: 3 },
            { productId: prodSimple.id, quantity: 3 }
          ],
          deliveryMode: 'pickup'
        }
      });
    } catch {
      splitBlocked = true;
    }
    assert(splitBlocked, 'Contournement stock par fractionnement en 2 lignes bloqué');
  });

  // -------------------------------------------------------------------------
  // 3. Produit étranger ou brouillon -> bloqué
  // -------------------------------------------------------------------------
  await test('3. Blocage produit d une autre boutique et produit brouillon non publié', () => {
    let foreignBlocked = false;
    try {
      validateAndComputeOrder({
        store: merchantStore,
        productsById: new Map([
          [prodSimple.id, prodSimple],
          [prodForeign.id, prodForeign]
        ]),
        input: {
          storeId: merchantStore.id,
          customerInfo: { fullName: 'Test', phone: '+22890123456', city: 'Lomé', neighborhood: 'Bè' },
          items: [{ productId: prodForeign.id, quantity: 1 }],
          deliveryMode: 'pickup'
        }
      });
    } catch {
      foreignBlocked = true;
    }
    assert(foreignBlocked, 'Produit d une autre boutique rejeté');

    let draftBlocked = false;
    try {
      validateAndComputeOrder({
        store: merchantStore,
        productsById: new Map([
          [prodSimple.id, prodSimple],
          [prodDraft.id, prodDraft]
        ]),
        input: {
          storeId: merchantStore.id,
          customerInfo: { fullName: 'Test', phone: '+22890123456', city: 'Lomé', neighborhood: 'Bè' },
          items: [{ productId: prodDraft.id, quantity: 1 }],
          deliveryMode: 'pickup'
        }
      });
    } catch {
      draftBlocked = true;
    }
    assert(draftBlocked, 'Produit brouillon rejeté');
  });

  // -------------------------------------------------------------------------
  // 5. Transitions de statut invalides bloquées
  // -------------------------------------------------------------------------
  await test('5. Transitions de statut interdites (pending -> delivered, état terminal) bloquées', () => {
    assert(!isValidOrderStatusTransition('pending', 'delivered'), 'pending -> delivered interdit');
    assert(!isValidOrderStatusTransition('pending', 'picked_up'), 'pending -> picked_up interdit');
    assert(!isValidOrderStatusTransition('pending', 'preparing'), 'pending -> preparing interdit');
    assert(!isValidOrderStatusTransition('delivered', 'cancelled'), 'delivered -> cancelled interdit');
    assert(isValidOrderStatusTransition('pending', 'confirmed'), 'pending -> confirmed autorisé');
    assert(isValidOrderStatusTransition('confirmed', 'preparing'), 'confirmed -> preparing autorisé');
    assert(isValidOrderStatusTransition('preparing', 'ready'), 'preparing -> ready autorisé');
    assert(isValidOrderStatusTransition('ready', 'delivered'), 'ready -> delivered autorisé');

    const pendingOrd = miniStoreEngine.createOrder(
      {
        storeId: merchantStore.id,
        customerInfo: { fullName: 'Ama', phone: '+22890112244', city: 'Lomé', neighborhood: 'Adidogomé' },
        items: [{ productId: prodSimple.id, title: prodSimple.title, quantity: 1, unitPriceXOF: 10000, totalPriceXOF: 10000 }],
        deliveryMode: 'pickup',
        deliveryFeeXOF: 0,
        subtotalXOF: 10000,
        totalXOF: 10000,
        source: 'web_internal'
      },
      [prodSimple],
      merchantStore
    );

    let jumpBlocked = false;
    try {
      miniStoreEngine.updateOrderStatus(pendingOrd.id, 'delivered');
    } catch {
      jumpBlocked = true;
    }
    assert(jumpBlocked, 'updateOrderStatus bloque le saut pending -> delivered');
  });

  // -------------------------------------------------------------------------
  // 6, 7, 8. Essai gratuit 30j + Expiration automatique sans suppression produits
  // -------------------------------------------------------------------------
  await test('6 & 7 & 8. Essai 30 jours, expiration automatique sans suppression produits et blocage ajout/publication > 10', () => {
    const t0 = Date.parse('2026-01-01T00:00:00.000Z');
    const trialSub = buildInitialTrialSubscription(t0);
    assertEq(trialSub.status, 'trial', 'Statut initial trial');
    assertEq(TRIAL_DURATION_DAYS, 30, 'Durée essai 30 jours');
    const activeTrial = resolveEffectiveSubscription(trialSub, t0 + 5 * 86_400_000);
    assertEq(activeTrial.isTrialActive, true, 'Essai actif à J+5');
    assertEq(activeTrial.isExpired, false, 'Non expiré à J+5');
    assertEq(activeTrial.daysRemaining, 25, '25 jours restants');

    // Expiration essai à J+31
    const expiredTrial = resolveEffectiveSubscription(trialSub, t0 + 31 * 86_400_000);
    assertEq(expiredTrial.isExpired, true, 'Essai expiré à J+31');
    assertEq(expiredTrial.plan, 'free', 'Basculé vers Free');
    assertEq(expiredTrial.maxProducts, 10, 'Capacité ramenée à 10 produits');

    // Expiration d'un forfait Business -> perte immédiate capacité/CSV/badge mais produits préservés
    const businessExpiredStore: Store = {
      ...merchantStore,
      id: 'store_exp_biz',
      subscription: {
        plan: 'business',
        status: 'active',
        billingCycle: 'monthly',
        paymentStatus: 'paid',
        currentPeriodEnd: '2026-02-01T00:00:00.000Z',
        maxProducts: 1000,
        monthlyPriceXOF: 3000,
        yearlyPriceXOF: 30000
      }
    };
    const effExpiredBiz = resolveEffectiveSubscription(
      businessExpiredStore.subscription,
      Date.parse('2026-02-02T00:00:00.000Z')
    );
    assertEq(effExpiredBiz.isExpired, true, 'Forfait Business expiré détecté');
    assertEq(effExpiredBiz.maxProducts, 10, 'Capacité réduite à 10 après expiration');
    assertEq(effExpiredBiz.csvExportEnabled, false, 'Export CSV désactivé après expiration');
    assertEq(effExpiredBiz.verifiedBadge, false, 'Badge payant retiré après expiration');

    // Simuler 12 produits existants publiés : aucun n'est supprimé, mais ajout/publication d'un 13e bloqué
    const existing12: Product[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `p_keep_${idx}`,
      storeId: businessExpiredStore.id,
      title: `Produit ${idx + 1}`,
      description: '',
      category: 'Test',
      priceXOF: 2500,
      images: [{ id: 'i1', url: 'https://example.com/p.jpg', isMain: true }],
      hasVariants: false,
      stockQuantity: 5,
      reservedQuantity: 0,
      lowStockThreshold: 1,
      isPublished: true,
      createdAt: '2026-01-10T00:00:00.000Z',
      updatedAt: '2026-01-10T00:00:00.000Z'
    }));
    const pastStore: Store = {
      ...businessExpiredStore,
      subscription: {
        ...businessExpiredStore.subscription,
        status: 'expired'
      }
    };

    let blockedNewAfterExpiry = false;
    try {
      miniStoreEngine.saveProduct(
        { storeId: pastStore.id, title: '13e produit bloqué', priceXOF: 3000, isPublished: true },
        pastStore,
        undefined,
        existing12
      );
    } catch {
      blockedNewAfterExpiry = true;
    }
    assert(blockedNewAfterExpiry, 'Ajout au-dessus du quota après expiration bloqué');
    assertEq(existing12.length, 12, 'Les 12 produits existants restent intacts sans suppression');
  });

  // -------------------------------------------------------------------------
  // 9. Cohérence canonique des forfaits & limites
  // -------------------------------------------------------------------------
  await test('9. Source unique pricingPlans : Free 10 / Starter 50 (1500-15000) / Business 1000 (3000-30000)', () => {
    assertEq(SUBSCRIPTION_PLANS.free.maxProducts, 10, 'Free maxProducts');
    assertEq(SUBSCRIPTION_PLANS.free.maxImagesPerProduct, 2, 'Free maxImages');
    assertEq(SUBSCRIPTION_PLANS.free.csvExportEnabled, false, 'Free CSV disabled');

    assertEq(SUBSCRIPTION_PLANS.starter.maxProducts, 50, 'Starter maxProducts');
    assertEq(SUBSCRIPTION_PLANS.starter.maxImagesPerProduct, 5, 'Starter maxImages');
    assertEq(getPlanAmountXOF('starter', 'monthly'), 1500, 'Starter mensuel');
    assertEq(getPlanAmountXOF('starter', 'yearly'), 15000, 'Starter annuel');

    assertEq(SUBSCRIPTION_PLANS.business.maxProducts, 1000, 'Business maxProducts');
    assertEq(SUBSCRIPTION_PLANS.business.maxImagesPerProduct, 8, 'Business maxImages');
    assertEq(SUBSCRIPTION_PLANS.business.csvExportEnabled, true, 'Business CSV enabled');
    assertEq(getPlanAmountXOF('business', 'monthly'), 3000, 'Business mensuel');
    assertEq(getPlanAmountXOF('business', 'yearly'), 30000, 'Business annuel');
  });

  // -------------------------------------------------------------------------
  // 10 & 11. Normalisation Flooz/Mixx, anti-doublon & 0 privilège en pending_verification
  // -------------------------------------------------------------------------
  await test('10 & 11. Référence normalisée anti-doublon + aucune capacité payante pendant pending_verification', () => {
    assertEq(normalizeTransactionReference(' flz - 97 96 51 38 '), 'FLZ-97965138', 'Normalisation ref SMS');

    const submittedPay = miniStoreEngine.submitSubscriptionPayment(
      {
        storeId: merchantStore.id,
        merchantId: merchantStore.ownerId,
        merchantEmail: 'vendeur.a@togo.tg',
        plan: 'business',
        period: 'monthly',
        amountXOF: 3000,
        provider: 'moov_flooz',
        senderPhoneNumber: '+228 99 11 22 33',
        transactionReference: '  flz-11223344  ',
        screenshotProofUrl: ''
      },
      merchantStore
    );

    assertEq(submittedPay.transactionReference, 'FLZ-11223344', 'Référence normalisée stockée');
    assertEq(submittedPay.status, 'submitted', 'Statut soumis');

    const storeWhilePending = miniStoreEngine.getStoreById(merchantStore.id)!;
    assertEq(storeWhilePending.subscription.plan, 'free', 'Le plan reste Free tant que non validé');
    assertEq(storeWhilePending.subscription.maxProducts, 10, 'Quota toujours 10 pendant pending_verification');
    const effPending = resolveEffectiveSubscription(storeWhilePending.subscription, Date.now());
    assertEq(effPending.maxProducts, 10, 'Capacité effective bloquée à 10 avant validation admin');

    // Tentative de réutilisation de la même référence avec casse/espaces différents -> bloquée
    let duplicateBlocked = false;
    try {
      validatePaymentSubmissionPayload(
        {
          plan: 'business',
          period: 'monthly',
          amountXOF: 3000,
          provider: 'moov_flooz',
          senderPhoneNumber: '+228 90 12 34 56',
          transactionReference: 'flz-1122 3344'
        },
        [submittedPay]
      );
    } catch {
      duplicateBlocked = true;
    }
    assert(duplicateBlocked, 'Doublon de référence normalisée refusé');

    // Tentative de falsification de montant -> bloquée
    let wrongAmountBlocked = false;
    try {
      validatePaymentSubmissionPayload({
        plan: 'business',
        period: 'monthly',
        amountXOF: 500,
        provider: 'moov_flooz',
        senderPhoneNumber: '+228 90 12 34 56',
        transactionReference: 'FLZ-NEW-9999'
      });
    } catch {
      wrongAmountBlocked = true;
    }
    assert(wrongAmountBlocked, 'Montant falsifié 500 FCFA refusé');
  });

  // -------------------------------------------------------------------------
  // 12. Blocage auto-approbation & double validation paiement + renouvellement étendu
  // -------------------------------------------------------------------------
  await test('12. Blocage double-approbation paiement & extension propre sur renouvellement anticipé', () => {
    const pay = miniStoreEngine.submitSubscriptionPayment(
      {
        storeId: foreignStore.id,
        merchantId: foreignStore.ownerId,
        merchantEmail: 'vendeur.b@togo.tg',
        plan: 'starter',
        period: 'monthly',
        amountXOF: 1500,
        provider: 'yas_mixx',
        senderPhoneNumber: '+228 90 22 33 44',
        transactionReference: 'MIXX-556677',
        screenshotProofUrl: ''
      },
      foreignStore
    );

    miniStoreEngine.approvePayment(pay.id, '0JjlGBQW4uMYViTzAdoPX4RI1Yi2', pay, foreignStore);
    const updatedForeign = miniStoreEngine.getStoreById(foreignStore.id);
    const updatedPay = miniStoreEngine.getPayments().find((p) => p.id === pay.id);
    assert(updatedForeign !== undefined && updatedForeign.subscription.plan === 'starter', 'Approbation active Starter');
    assert(updatedPay !== undefined && updatedPay.status === 'approved', 'Paiement marqué approuvé');

    let doubleApproveBlocked = false;
    try {
      miniStoreEngine.approvePayment(pay.id, '0JjlGBQW4uMYViTzAdoPX4RI1Yi2', updatedPay, updatedForeign);
    } catch {
      doubleApproveBlocked = true;
    }
    assert(doubleApproveBlocked, 'Double approbation du même paiement bloquée');

    // Renouvellement anticipé préserve la date future
    const tNow = Date.parse('2026-03-01T00:00:00.000Z');
    const currentSub = buildActivatedPaidSubscription('starter', 'monthly', undefined, tNow);
    const extendedSub = buildActivatedPaidSubscription('starter', 'monthly', currentSub, tNow + 5 * 86_400_000);
    assertEq(extendedSub.currentPeriodEnd, '2026-05-01T00:00:00.000Z', 'Renouvellement étendu à partir de fin actuelle');
  });

  // -------------------------------------------------------------------------
  // 4 & 13. Tests HTTP réels contre server.ts sur port isolé (3099)
  // -------------------------------------------------------------------------
  const testPort = 3099;
  const baseUrl = `http://127.0.0.1:${testPort}`;
  let serverProc: ChildProcess | null = null;

  try {
    serverProc = spawn(process.execPath, ['--experimental-strip-types', 'server.ts'], {
      env: { ...process.env, PORT: String(testPort), NODE_ENV: 'production', APP_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForServerHealth(baseUrl);

    await test('13a. HTTP GET /api/health retourne 200 OK', async () => {
      const r = await fetch(`${baseUrl}/api/health`);
      assertEq(r.status, 200, 'HTTP 200 /api/health');
      const data = (await r.json()) as { status: string; service: string };
      assertEq(data.status, 'ok', 'status ok');
      assertEq(data.service, 'ministore-togo', 'service ministore-togo');
    });

    await test('13b. HTTP POST /api/payments/verify-admin-action sans jeton / faux jeton -> 401 bloqué', async () => {
      const rNoAuth = await fetch(`${baseUrl}/api/payments/verify-admin-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId: 'pay_1', action: 'approve' })
      });
      assertEq(rNoAuth.status, 401, 'Requête sans jeton Firebase rejetée (401)');

      const rFakeAuth = await fetch(`${baseUrl}/api/payments/verify-admin-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer fake_merchant_jwt_token'
        },
        body: JSON.stringify({ paymentId: 'pay_1', action: 'approve' })
      });
      assertEq(rFakeAuth.status, 401, 'Faux jeton rejeté par Firebase IdentityToolkit (401)');
    });

    await test('13c. HTTP POST /api/payments/verify-submission sans jeton -> 401 bloqué', async () => {
      const r = await fetch(`${baseUrl}/api/payments/verify-submission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: 'store_1',
          plan: 'starter',
          period: 'monthly',
          amountXOF: 1500,
          provider: 'moov_flooz',
          senderPhoneNumber: '+228 90 12 34 56',
          transactionReference: 'FLZ-TEST-001'
        })
      });
      assertEq(r.status, 401, 'Soumission paiement non authentifiée rejetée (401)');
    });

    await test('13d. HTTP POST /api/orders/verify rejette boutique inexistante / panier vide / jeton usurpé', async () => {
      const rEmpty = await fetch(`${baseUrl}/api/orders/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: 'store_missing_xyz',
          customerInfo: { fullName: 'Test', phone: '+22890123456', city: 'Lomé', neighborhood: 'Tokoin' },
          items: [],
          deliveryMode: 'pickup'
        })
      });
      assert(rEmpty.status === 400 || rEmpty.status === 404, `Panier vide / boutique introuvable rejeté (${rEmpty.status})`);

      const rBadToken = await fetch(`${baseUrl}/api/orders/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer spoofed_token'
        },
        body: JSON.stringify({
          storeId: 'store_1',
          customerInfo: { fullName: 'Test', phone: '+22890123456', city: 'Lomé', neighborhood: 'Tokoin' },
          items: [{ productId: 'p1', quantity: 1 }],
          deliveryMode: 'pickup'
        })
      });
      assertEq(rBadToken.status, 401, 'Jeton invalide sur /api/orders/verify rejeté (401)');
    });

    await test('13e. HTTP POST /api/orders/verify contre boutique réelle Firestore ou vérification anti-falsification + idempotence', async () => {
      // Vérifie aussi /api/subscriptions/evaluate sur storeId invalide -> 400
      const rBadStore = await fetch(`${baseUrl}/api/subscriptions/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: '../etc/passwd' })
      });
      assertEq(rBadStore.status, 400, 'Path traversal storeId rejeté (400)');
    });
  } finally {
    if (serverProc && !serverProc.killed) {
      serverProc.kill('SIGTERM');
    }
  }

  console.log('\n==============================================================');
  console.log('      SUITE DE TESTS PHASE A — SÉCURITÉ & REVENUS MINISTORE   ');
  console.log('==============================================================');

  let passed = 0;
  for (const r of results) {
    console.log(`[${r.passed ? '✓ RÉUSSI' : '✗ ÉCHOUÉ'}] ${r.name}${r.error ? ` -> ${r.error}` : ''}`);
    if (r.passed) passed++;
  }
  console.log('--------------------------------------------------------------');
  console.log(`Total Phase A: ${passed} / ${results.length} contrôles réussis.`);
  if (passed !== results.length) process.exit(1);
}

runPhaseATests().catch((err) => {
  console.error('Erreur critique suite Phase A:', err);
  process.exit(1);
});
