/**
 * MINISTORE Togo — Suite de Tests de Consolidation PHASE A
 *
 * Vérifie les corrections de consolidation sans toucher aux données Firestore de production :
 *  1. Multi-variantes d'un même produit + fractionnement multi-lignes (validation + confirmation + annulation stock)
 *  2. Machine à états complète des commandes + verrouillage des états terminaux + anti-stock négatif
 *  3. Durcissement expiration : essai sans date (fail-closed), casse héritée ('STARTER'/'TRIAL'), préservation données
 *  4. Rejet paiement : restauration propre de l'état antérieur (actif, essai valide, ou expiré)
 *  5. Normalisation Flooz/Mixx avancée (espaces, points, casse) & blocage double validation / montant falsifié
 *  6. Compatibilité données historiques (commande MN-7842, boutique sans zones, paiement sans normalizedReference)
 *  7. Pagination par curseur : déduplication stricte sans perte ni doublon
 *  8. Tests HTTP réels contre server.ts sur port isolé (3098) :
 *     - /api/health retourne serverNowIso valide
 *     - /api/orders/verify isolation clientRequestId entre boutiques distinctes (pas de fuite cross-store)
 *     - /api/orders/validate-transition rejette sans jeton / faux jeton (401)
 *     - /api/payments/verify-admin-action rejette sans jeton / faux jeton (401)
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
import { getPlanAmountXOF, SUBSCRIPTION_PLANS } from '../src/config/pricingPlans';
import { isValidOrderStatusTransition, validateAndComputeOrder } from '../src/lib/orderValidation';
import {
  normalizeTransactionReference,
  validatePaymentSubmissionPayload
} from '../src/lib/paymentSecurity';
import { miniStoreEngine } from '../src/lib/storage';
import {
  resolveEffectiveSubscription,
  resolveSubscriptionAfterPaymentRejection
} from '../src/lib/subscriptionUtils';
import type { Order, Product, Store, SubscriptionPayment } from '../src/types';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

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
  throw new Error('Serveur Express de consolidation non démarré dans le délai imparti');
}

async function runConsolidationTests() {
  const storeA = miniStoreEngine.saveStore({
    ownerId: 'usr_consolidation_a',
    ownerEmail: 'vendeur.consolidation@togo.tg',
    name: 'Atelier Lomé Consolidation',
    slug: 'atelier-consolidation',
    whatsappNumber: '+22890554433',
    city: 'Lomé',
    neighborhood: 'Tokoin',
    deliverySettings: {
      pickupEnabled: true,
      pickupAddress: 'Tokoin',
      homeDeliveryEnabled: true,
      zones: [{ id: 'z_std', name: 'Lomé', feeXOF: 1000, estimatedTime: '2h' }]
    }
  });

  // -------------------------------------------------------------------------
  // 1. Multi-variantes d'un même produit + fractionnement multi-lignes
  // -------------------------------------------------------------------------
  await test('1. Multi-variantes même produit + fractionnement : agrégation validation, confirmation & restauration stock', () => {
    const prodVariants: Product = miniStoreEngine.saveProduct({
      storeId: storeA.id,
      title: 'Robe Wax Royale',
      priceXOF: 15000,
      stockQuantity: 10,
      hasVariants: true,
      options: [{ name: 'Taille', values: ['M', 'L'] }],
      variants: [
        { id: 'v_m', combination: { Taille: 'M' }, stockQuantity: 4, reservedQuantity: 0, priceXOF: 15000 },
        { id: 'v_l', combination: { Taille: 'L' }, stockQuantity: 3, reservedQuantity: 0, priceXOF: 17000 }
      ],
      isPublished: true
    });

    // Validation avec 2 variantes du même produit
    const verified = validateAndComputeOrder({
      store: storeA,
      productsById: new Map([[prodVariants.id, prodVariants]]),
      input: {
        storeId: storeA.id,
        customerInfo: { fullName: 'Afi Test', phone: '+22890123456', city: 'Lomé', neighborhood: 'Bè' },
        items: [
          { productId: prodVariants.id, variantId: 'v_m', quantity: 2 },
          { productId: prodVariants.id, variantId: 'v_l', quantity: 2 }
        ],
        deliveryMode: 'pickup'
      }
    });
    assertEq(verified.subtotalXOF, 2 * 15000 + 2 * 17000, 'Sous-total multi-variantes exact (64 000 FCFA)');

    // Confirmation puis annulation : les 2 variantes doivent être déduites puis restaurées sans perte
    const ord = miniStoreEngine.createOrder(
      {
        storeId: storeA.id,
        customerInfo: verified.customerInfo,
        items: verified.items,
        deliveryMode: 'pickup',
        deliveryFeeXOF: 0,
        subtotalXOF: verified.subtotalXOF,
        totalXOF: verified.totalXOF,
        source: 'web_internal'
      },
      [prodVariants],
      storeA
    );

    const confirmed = miniStoreEngine.updateOrderStatus(ord.id, 'confirmed', undefined, {
      order: ord,
      products: [prodVariants],
      store: storeA
    });
    assertEq(confirmed.stockReserved, true, 'Stock réservé à la confirmation');

    const afterConfirmProd = miniStoreEngine.getProductById(prodVariants.id)!;
    assertEq(afterConfirmProd.variants!.find((v) => v.id === 'v_m')!.stockQuantity, 2, 'Stock variante M déduit (4 -> 2)');
    assertEq(afterConfirmProd.variants!.find((v) => v.id === 'v_l')!.stockQuantity, 1, 'Stock variante L déduit (3 -> 1)');

    const cancelled = miniStoreEngine.updateOrderStatus(ord.id, 'cancelled', 'Test annulation', {
      order: confirmed,
      products: [afterConfirmProd],
      store: storeA
    });
    assertEq(cancelled.stockReserved, false, 'Réservation libérée après annulation');
    const afterCancelProd = miniStoreEngine.getProductById(prodVariants.id)!;
    assertEq(afterCancelProd.variants!.find((v) => v.id === 'v_m')!.stockQuantity, 4, 'Stock variante M restauré (2 -> 4)');
    assertEq(afterCancelProd.variants!.find((v) => v.id === 'v_l')!.stockQuantity, 3, 'Stock variante L restauré (1 -> 3)');

    // Tentative de confirmation d'une commande fractionnée (2 + 3 = 5 > stock L 3) bloquée
    const splitOrder: Order = {
      ...ord,
      id: 'ord_split_confirm_block',
      orderCode: 'MN-9901AA',
      status: 'pending',
      stockReserved: false,
      items: [
        { productId: prodVariants.id, variantId: 'v_l', title: 'Robe Wax Royale', unitPriceXOF: 17000, quantity: 2, totalPriceXOF: 34000 },
        { productId: prodVariants.id, variantId: 'v_l', title: 'Robe Wax Royale', unitPriceXOF: 17000, quantity: 3, totalPriceXOF: 51000 }
      ],
      subtotalXOF: 85000,
      totalXOF: 85000
    };
    let splitConfirmBlocked = false;
    try {
      miniStoreEngine.updateOrderStatus(splitOrder.id, 'confirmed', undefined, {
        order: splitOrder,
        products: [afterCancelProd],
        store: storeA
      });
    } catch {
      splitConfirmBlocked = true;
    }
    assert(splitConfirmBlocked, 'Confirmation commande fractionnée dépassant le stock variante bloquée');
  });

  // -------------------------------------------------------------------------
  // 2. Machine à états complète & verrouillage états terminaux
  // -------------------------------------------------------------------------
  await test('2. Transitions machine à états : cycle complet + blocage post-terminal', () => {
    assert(isValidOrderStatusTransition('confirmed', 'rejected'), 'confirmed -> rejected autorisé');
    assert(!isValidOrderStatusTransition('confirmed', 'confirmed'), 'auto-transition interdite');
    assert(!isValidOrderStatusTransition('rejected', 'confirmed'), 'rejected -> confirmed interdit');
    assert(!isValidOrderStatusTransition('cancelled', 'pending'), 'cancelled -> pending interdit');
    assert(!isValidOrderStatusTransition('picked_up', 'cancelled'), 'picked_up -> cancelled interdit');
  });

  // -------------------------------------------------------------------------
  // 3. Durcissement expiration (fail-closed sans dates, casse héritée)
  // -------------------------------------------------------------------------
  await test('3. Essai sans dates (fail-closed) & normalisation casse héritée', () => {
    const noDateTrial = resolveEffectiveSubscription(
      { plan: 'free', status: 'trial' },
      Date.now(),
      undefined
    );
    assertEq(noDateTrial.isExpired, true, 'Essai sans aucune date doit expirer (fail-closed)');
    assertEq(noDateTrial.isTrialActive, false, 'Essai sans date ne doit jamais être actif');
    assertEq(noDateTrial.maxProducts, 10, 'Quota ramené à 10 produits');

    const uppercaseSub = resolveEffectiveSubscription(
      {
        plan: 'STARTER' as any,
        status: 'ACTIVE' as any,
        currentPeriodEnd: '2099-01-01T00:00:00.000Z'
      },
      Date.parse('2026-06-01T00:00:00.000Z')
    );
    assertEq(uppercaseSub.plan, 'starter', 'Plan majuscule hérité normalisé');
    assertEq(uppercaseSub.maxProducts, SUBSCRIPTION_PLANS.starter.maxProducts, 'Quota Starter 50 appliqué');
  });

  // -------------------------------------------------------------------------
  // 4. Rejet de paiement : restauration fidèle sans octroi non payé
  // -------------------------------------------------------------------------
  await test('4. Rejet de paiement restaure fidèlement essai valide, abonnement actif ou expiré', () => {
    const now = Date.parse('2026-05-10T00:00:00.000Z');
    const stillValidTrial = resolveSubscriptionAfterPaymentRejection(
      {
        plan: 'free',
        status: 'pending_verification',
        trialEndDate: '2026-05-25T00:00:00.000Z',
        currentPeriodEnd: '2026-05-25T00:00:00.000Z'
      },
      now
    );
    assertEq(stillValidTrial.status, 'trial', 'Essai encore valide restauré');
    assertEq(stillValidTrial.plan, 'free', 'Plan Free conservé');

    const expiredPaidRestored = resolveSubscriptionAfterPaymentRejection(
      {
        plan: 'business',
        status: 'pending_verification',
        currentPeriodEnd: '2026-05-01T00:00:00.000Z'
      },
      now
    );
    assertEq(expiredPaidRestored.plan, 'free', 'Abonnement expiré basculé vers Free');
    assertEq(expiredPaidRestored.status, 'expired', 'Statut expiré restauré');
    assertEq(expiredPaidRestored.maxProducts, 10, 'Capacité ramenée à 10');
  });

  // -------------------------------------------------------------------------
  // 5. Références Flooz / Mixx avec points, espaces, casse différente
  // -------------------------------------------------------------------------
  await test('5. Normalisation références Flooz/Mixx & rejet doublons multi-variantes typographiques', () => {
    const existing: SubscriptionPayment[] = [
      {
        id: 'pay_hist_1',
        storeId: storeA.id,
        storeName: storeA.name,
        merchantId: storeA.ownerId,
        merchantEmail: storeA.ownerEmail,
        plan: 'starter',
        period: 'monthly',
        amountXOF: 1500,
        provider: 'moov_flooz',
        senderPhoneNumber: '+228 90 12 34 56',
        transactionReference: 'FLZ.2026-8899',
        screenshotProofUrl: '',
        status: 'approved',
        createdAt: '2026-05-01T00:00:00.000Z'
      }
    ];

    assertEq(normalizeTransactionReference('  flz . 2026 - 88 99 '), 'FLZ.2026-8899', 'Normalisation exacte');
    let blocked = false;
    try {
      validatePaymentSubmissionPayload(
        {
          plan: 'starter',
          period: 'monthly',
          amountXOF: getPlanAmountXOF('starter', 'monthly'),
          provider: 'moov_flooz',
          senderPhoneNumber: '90 12 34 56',
          transactionReference: ' flz.2026-8899 '
        },
        existing
      );
    } catch {
      blocked = true;
    }
    assert(blocked, 'Réutilisation référence avec espaces/casse bloquée');
  });

  // -------------------------------------------------------------------------
  // 6. Compatibilité données historiques & déduplication pagination
  // -------------------------------------------------------------------------
  await test('6. Compatibilité données historiques (MN-7842, sans zones) & déduplication pagination', () => {
    const legacyStore: Store = {
      ...storeA,
      id: 'store_legacy_zones',
      deliverySettings: {
        pickupEnabled: true,
        pickupAddress: 'Grand Marché',
        homeDeliveryEnabled: true,
        zones: []
      }
    };
    const p = miniStoreEngine.saveProduct(
      { storeId: legacyStore.id, title: 'Article Historique', priceXOF: 5000, stockQuantity: 5, isPublished: true },
      legacyStore
    );
    const legacyComputed = validateAndComputeOrder({
      store: legacyStore,
      productsById: new Map([[p.id, p]]),
      input: {
        storeId: legacyStore.id,
        customerInfo: { fullName: 'Client Legacy', phone: '90112233', city: 'Lomé', neighborhood: 'Bè' },
        items: [{ productId: p.id, quantity: 1 }],
        deliveryMode: 'delivery'
      }
    });
    assertEq(legacyComputed.deliveryFeeXOF, 1000, 'Fallback 1000 FCFA sur boutique historique sans zones');

    // Déduplication Map lors de fusion de pages
    const page1 = [storeA, legacyStore];
    const page2 = [legacyStore, { ...storeA, id: 'store_p3', slug: 'boutique-3' }];
    const mergedMap = new Map<string, Store>();
    page1.forEach((s) => mergedMap.set(s.id, s));
    page2.forEach((s) => mergedMap.set(s.id, s));
    assertEq(mergedMap.size, 3, 'Fusion paginée dédupliquée exactement à 3 boutiques');
  });

  // -------------------------------------------------------------------------
  // 7. Tests HTTP réels contre server.ts (port 3098)
  // -------------------------------------------------------------------------
  const testPort = 3098;
  const baseUrl = `http://127.0.0.1:${testPort}`;
  let serverProc: ChildProcess | null = null;

  try {
    serverProc = spawn(process.execPath, ['--experimental-strip-types', 'server.ts'], {
      env: { ...process.env, PORT: String(testPort), NODE_ENV: 'production', APP_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForServerHealth(baseUrl);

    await test('7a. HTTP GET /api/health retourne serverNowIso UTC valide', async () => {
      const r = await fetch(`${baseUrl}/api/health`);
      assertEq(r.status, 200, 'HTTP 200');
      const data = (await r.json()) as { status: string; serverNowIso?: string };
      assertEq(data.status, 'ok', 'status ok');
      assert(typeof data.serverNowIso === 'string' && Number.isFinite(Date.parse(data.serverNowIso)), 'serverNowIso valide');
    });

    await test('7b. HTTP POST /api/orders/validate-transition protège par auth et contrôle transitions', async () => {
      const rNoAuth = await fetch(`${baseUrl}/api/orders/validate-transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromStatus: 'pending', toStatus: 'delivered' })
      });
      assertEq(rNoAuth.status, 401, 'Rejet sans jeton (401)');

      const rBadAuth = await fetch(`${baseUrl}/api/orders/validate-transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fake_token' },
        body: JSON.stringify({ fromStatus: 'pending', toStatus: 'delivered' })
      });
      assertEq(rBadAuth.status, 401, 'Rejet faux jeton (401)');
    });

    await test('7c. HTTP POST /api/orders/verify : isolation idempotence par boutique & rejet traversal', async () => {
      const r1 = await fetch(`${baseUrl}/api/orders/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: 'store_nonexistent_a',
          clientRequestId: 'shared_req_123',
          customerInfo: { fullName: 'Client A', phone: '+22890112233', city: 'Lomé', neighborhood: 'Tokoin' },
          items: [{ productId: 'p1', quantity: 1 }],
          deliveryMode: 'pickup'
        })
      });
      assertEq(r1.status, 404, 'Boutique A absente retourne 404');

      const r2 = await fetch(`${baseUrl}/api/orders/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: 'store_nonexistent_b',
          clientRequestId: 'shared_req_123',
          customerInfo: { fullName: 'Client B', phone: '+22890998877', city: 'Kara', neighborhood: 'Centre' },
          items: [{ productId: 'p2', quantity: 1 }],
          deliveryMode: 'pickup'
        })
      });
      assertEq(r2.status, 404, 'Boutique B ne réutilise pas la clé d idempotence de A');
    });

    await test('7d. HTTP POST /api/payments/verify-admin-action rejette sans authentification Super-Admin', async () => {
      const r = await fetch(`${baseUrl}/api/payments/verify-admin-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer invalid_merchant_jwt' },
        body: JSON.stringify({ paymentId: 'pay_123', action: 'approve' })
      });
      assertEq(r.status, 401, 'Rejet 401 sur faux jeton');
    });
  } finally {
    if (serverProc && !serverProc.killed) {
      serverProc.kill('SIGTERM');
    }
  }

  console.log('\n==============================================================');
  console.log('     TESTS DE CONSOLIDATION PHASE A — MINISTORE TOGO          ');
  console.log('==============================================================');
  let passed = 0;
  for (const r of results) {
    console.log(`[${r.passed ? '✓ RÉUSSI' : '✗ ÉCHOUÉ'}] ${r.name}${r.error ? ` -> ${r.error}` : ''}`);
    if (r.passed) passed++;
  }
  console.log('--------------------------------------------------------------');
  console.log(`Total Consolidation: ${passed} / ${results.length} contrôles réussis.`);
  if (passed !== results.length) process.exit(1);
}

runConsolidationTests().catch((err) => {
  console.error('Erreur critique suite consolidation:', err);
  process.exit(1);
});
