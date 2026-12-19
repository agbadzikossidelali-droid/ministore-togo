/**
 * MINISTORE Togo — Suite complète de validation H1 à H5 (Transactions Admin SDK,
 * Idempotence persistante, Règles Firestore DEV, Isolation & Anti-Replay)
 *
 * NOTE DE TRANSPARENCE :
 * - Aucun accès ni modification de PRODUCTION (`clean-summit-2bvhw`).
 * - Aucune donnée de test écrite dans Firestore DEV réel : utilise un simulateur
 *   transactionnel fidèle à `firebase-admin/firestore` pour valider
 *   `server/firestoreTransactions.ts` et des tests HTTP réels sur `server.ts`.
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

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type { Firestore } from 'firebase-admin/firestore';
import {
  hashPaymentReferenceKey,
  HttpAppError,
  initStorePrivateMetricsWithTransaction,
  processAdminPaymentActionWithTransaction,
  submitSubscriptionPaymentWithTransaction,
  transitionOrderStatusWithTransaction,
  verifyAndCreateOrderWithTransaction,
  type ServerAuthActor
} from '../server/firestoreTransactions.ts';
import { miniStoreEngine } from '../src/lib/storage.ts';
import type { Product, Store } from '../src/types/index.ts';

function cloneData<T>(val: T): T {
  return val === undefined ? val : JSON.parse(JSON.stringify(val));
}

function setNestedField(target: Record<string, any>, dottedKey: string, value: any) {
  const parts = dottedKey.split('.');
  let cur: Record<string, any> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!cur[p] || typeof cur[p] !== 'object') {
      cur[p] = {};
    }
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = cloneData(value);
}

/**
 * Simulateur Firestore Admin SDK supportant `collection`, `doc`, `where().limit()`,
 * et `runTransaction` (copie transactionnelle avec commit atomique ou rollback).
 */
class InMemoryAdminFirestore {
  private readonly docs = new Map<string, Record<string, any>>();

  public seedDoc(docPath: string, data: Record<string, any>) {
    this.docs.set(docPath, cloneData(data));
  }

  public getDocSync(docPath: string): Record<string, any> | undefined {
    const d = this.docs.get(docPath);
    return d ? cloneData(d) : undefined;
  }

  public countCollectionPrefix(prefix: string): number {
    let n = 0;
    for (const k of this.docs.keys()) {
      if (k.startsWith(prefix)) n++;
    }
    return n;
  }

  private makeDocRef(docPath: string): any {
    const segments = docPath.split('/');
    const id = segments[segments.length - 1];
    return {
      id,
      path: docPath,
      collection: (sub: string) => this.collection(`${docPath}/${sub}`)
    };
  }

  public collection(colPath: string): any {
    const makeQuery = (filters: Array<{ field: string; value: any }>, maxDocs?: number) => ({
      path: colPath,
      _filters: filters,
      _maxDocs: maxDocs,
      where: (field: string, op: string, value: any) => {
        if (op !== '==') throw new Error(`Opérateur non supporté dans le mock: ${op}`);
        return makeQuery([...filters, { field, value }], maxDocs);
      },
      limit: (n: number) => makeQuery(filters, n)
    });

    return {
      path: colPath,
      doc: (id: string) => this.makeDocRef(`${colPath}/${id}`),
      where: (field: string, op: string, value: any) => {
        if (op !== '==') throw new Error(`Opérateur non supporté dans le mock: ${op}`);
        return makeQuery([{ field, value }]);
      },
      limit: (n: number) => makeQuery([], n)
    };
  }

  public async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    const staged = new Map<string, Record<string, any>>(
      Array.from(this.docs.entries()).map(([k, v]) => [k, cloneData(v)])
    );

    const tx = {
      get: async (target: any) => {
        // Query object
        if (target && '_filters' in target) {
          const prefix = `${target.path}/`;
          const matched: Array<{ id: string; exists: boolean; data: () => Record<string, any> }> = [];
          for (const [key, val] of staged.entries()) {
            if (!key.startsWith(prefix)) continue;
            const remainder = key.slice(prefix.length);
            if (remainder.includes('/')) continue;
            const ok = target._filters.every((f: { field: string; value: any }) => val[f.field] === f.value);
            if (ok) {
              matched.push({
                id: remainder,
                exists: true,
                data: () => cloneData(val)
              });
              if (target._maxDocs && matched.length >= target._maxDocs) break;
            }
          }
          return { docs: matched, empty: matched.length === 0, size: matched.length };
        }

        // DocumentReference
        const docPath = target.path as string;
        const val = staged.get(docPath);
        return {
          id: target.id,
          exists: Boolean(val),
          data: () => (val ? cloneData(val) : undefined)
        };
      },
      set: (ref: any, data: Record<string, any>, opts?: { merge?: boolean }) => {
        const current = staged.get(ref.path) || {};
        if (opts?.merge) {
          staged.set(ref.path, { ...current, ...cloneData(data) });
        } else {
          staged.set(ref.path, cloneData(data));
        }
      },
      update: (ref: any, patch: Record<string, any>) => {
        const current = staged.get(ref.path);
        if (!current) {
          throw new Error(`Document introuvable lors de tx.update(${ref.path})`);
        }
        const next = cloneData(current);
        for (const [k, v] of Object.entries(patch)) {
          if (k.includes('.')) {
            setNestedField(next, k, v);
          } else {
            next[k] = cloneData(v);
          }
        }
        staged.set(ref.path, next);
      }
    };

    const result = await fn(tx);
    // Commit atomique
    this.docs.clear();
    for (const [k, v] of staged.entries()) {
      this.docs.set(k, v);
    }
    return result;
  }

  public asFirestore(): Firestore {
    return this as unknown as Firestore;
  }
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`❌ FAIL: ${name}`);
    console.error('  ->', err instanceof Error ? err.message : String(err));
  }
}

async function waitForHealth(baseUrl: string, timeoutMs = 10000) {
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
  throw new Error('Serveur HTTP de test H1-H5 injoignable');
}

function buildTestStore(overrides: Partial<Store> = {}): Store {
  return {
    id: 'store_sec_a',
    ownerId: 'uid_merchant_a',
    ownerEmail: '',
    name: 'Boutique Sécurité A',
    slug: 'boutique-sec-a',
    description: 'Description',
    sector: 'vetements',
    logoUrl: '',
    bannerUrl: '',
    whatsappNumber: '+22890112233',
    callNumber: '+22890112233',
    city: 'Lomé',
    neighborhood: 'Tokoin',
    addressDetails: '',
    floozNumber: '+22899112233',
    mixxNumber: '+22890112233',
    deliverySettings: {
      pickupEnabled: true,
      pickupAddress: 'Tokoin',
      homeDeliveryEnabled: true,
      zones: [{ id: 'z_lome', name: 'Lomé Centre', feeXOF: 1500, estimatedTime: '2h' }]
    },
    subscription: {
      plan: 'free',
      status: 'trial',
      trialEndDate: '2099-01-01T00:00:00.000Z',
      currentPeriodEnd: '2099-01-01T00:00:00.000Z',
      maxProducts: 10,
      monthlyPriceXOF: 0,
      yearlyPriceXOF: 0
    },
    metrics: {
      totalOrders: 0,
      totalRevenueXOF: 0,
      viewsCount: 0,
      ratingAvg: 5,
      reviewCount: 0
    },
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

function buildTestProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod_wax_1',
    storeId: 'store_sec_a',
    title: 'Robe Wax Prestige',
    description: 'Description',
    category: 'Mode',
    priceXOF: 15000,
    isPublished: true,
    images: [],
    hasVariants: true,
    options: [{ name: 'Taille', values: ['M', 'L'] }],
    variants: [
      { id: 'var_m', combination: { Taille: 'M' }, stockQuantity: 4, reservedQuantity: 0, priceXOF: 15000 },
      { id: 'var_l', combination: { Taille: 'L' }, stockQuantity: 2, reservedQuantity: 0, priceXOF: 17500 }
    ],
    stockQuantity: 6,
    reservedQuantity: 0,
    lowStockThreshold: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

async function runSuite() {
  console.log('=== SUITE COMPLÈTE REMÉDIATION H1 -> H5 (MINISTORE DEV) ===\n');

  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.dev.rules'), 'utf8');

  // -------------------------------------------------------------------------
  // H1 : Règles & logique métier des avis
  // -------------------------------------------------------------------------
  await test('H1. Règles & stockage avis : auth requise, commande livrée de l’acheteur, avis unique, createdAt immuable', () => {
    assert.ok(rulesText.includes('match /reviews/{reviewId}'));
    assert.ok(rulesText.includes('allow create: if isSignedIn()'));
    assert.ok(rulesText.includes('reviewId == incoming().orderId'));
    assert.ok(rulesText.includes('.data.customerId == request.auth.uid'));
    assert.ok(rulesText.includes(".data.status in ['delivered', 'picked_up']"));
    assert.ok(rulesText.includes("(!('createdAt' in existing()) || incoming().createdAt == existing().createdAt)"));

    const st = miniStoreEngine.saveStore({
      ownerId: 'uid_m_h1',
      name: 'Boutique H1',
      slug: 'boutique-h1-test',
      whatsappNumber: '+22890001122'
    });
    const rev = miniStoreEngine.addReview({
      storeId: st.id,
      orderId: 'ord_h1_unique',
      orderCode: 'MN-112233',
      customerName: 'Koffi Client',
      rating: 5,
      comment: 'Excellent article'
    });
    assert.equal(rev.id, 'ord_h1_unique', 'L’ID local doit correspondre à orderId pour l’unicité');

    assert.throws(
      () =>
        miniStoreEngine.addReview({
          storeId: st.id,
          orderId: 'ord_h1_unique',
          orderCode: 'MN-112233',
          customerName: 'Koffi Client',
          rating: 1,
          comment: 'Doublon bloqué'
        }),
      /déjà publié/
    );
  });

  // -------------------------------------------------------------------------
  // H2 : Recalcul serveur, création atomique orders + orderTracking, idempotence persistante
  // -------------------------------------------------------------------------
  await test('H2. Transaction serveur /api/orders/verify : recalcul autoritatif, double écriture atomique & idempotence persistante', async () => {
    assert.ok(
      /match \/orders\/\{orderId\}[\s\S]*allow create:[\s\S]*isAdmin\(\);/.test(rulesText),
      'orders allow create doit exiger isAdmin()'
    );
    assert.ok(
      /match \/orderTracking\/\{orderCode\}[\s\S]*allow create:[\s\S]*isAdmin\(\);/.test(rulesText),
      'orderTracking allow create doit exiger isAdmin()'
    );

    const mockDb = new InMemoryAdminFirestore();
    const store = buildTestStore();
    const prod = buildTestProduct();
    mockDb.seedDoc(`stores/${store.id}`, store);
    mockDb.seedDoc(`stores/${store.id}/products/${prod.id}`, prod);

    const buyer: ServerAuthActor = {
      uid: 'uid_buyer_1',
      email: 'buyer@togo.tg',
      emailVerified: true,
      isSuperAdmin: false
    };

    const spoofedBody: any = {
      storeId: store.id,
      clientRequestId: 'req_client_h2_001',
      customerInfo: {
        fullName: 'Afi Acheteuse',
        phone: '+22890123456',
        city: 'Lomé',
        neighborhood: 'Tokoin'
      },
      items: [
        {
          productId: prod.id,
          variantId: 'var_l',
          quantity: 2,
          unitPriceXOF: 1, // falsification client ignorée
          totalPriceXOF: 2
        }
      ],
      deliveryMode: 'delivery',
      deliveryZoneId: 'z_lome',
      deliveryFeeXOF: 0, // falsification client ignorée
      subtotalXOF: 2,
      totalXOF: 2,
      status: 'delivered', // falsification statut ignorée
      stockReserved: true
    };

    const res1 = await verifyAndCreateOrderWithTransaction({
      db: mockDb.asFirestore(),
      authUser: buyer,
      body: spoofedBody,
      nowMs: 1_780_000_000_000
    });

    assert.equal(res1.persisted, true);
    assert.equal(res1.deduplicated, false);
    assert.equal(res1.order.subtotalXOF, 2 * 17500);
    assert.equal(res1.order.deliveryFeeXOF, 1500);
    assert.equal(res1.order.totalXOF, 36500);
    assert.equal(res1.order.status, 'pending');
    assert.equal(res1.order.stockReserved, false);
    assert.equal(res1.order.customerId, 'uid_buyer_1');

    const storedOrder = mockDb.getDocSync(`stores/${store.id}/orders/${res1.order.id}`);
    const storedTracking = mockDb.getDocSync(`orderTracking/${res1.order.orderCode}`);
    assert.ok(storedOrder, 'Commande persistée dans Firestore');
    assert.ok(storedTracking, 'Suivi orderTracking persisté dans la même transaction');
    assert.equal(storedTracking.orderId, res1.order.id);
    assert.equal(storedTracking.totalXOF, 36500);
    assert.equal(storedTracking.status, 'pending');
    assert.equal(storedTracking.customerInfo, undefined, 'Zéro PII dans orderTracking');

    // Rejeu idempotent avec même clientRequestId -> aucun doublon créé
    const res2 = await verifyAndCreateOrderWithTransaction({
      db: mockDb.asFirestore(),
      authUser: buyer,
      body: spoofedBody,
      nowMs: 1_780_000_005_000
    });
    assert.equal(res2.deduplicated, true);
    assert.equal(res2.order.id, res1.order.id);
    assert.equal(res2.order.orderCode, res1.order.orderCode);
    assert.equal(mockDb.countCollectionPrefix(`stores/${store.id}/orders/`), 1);
    assert.equal(mockDb.countCollectionPrefix('orderTracking/'), 1);

    // Stock dépassé rejeté
    await assert.rejects(
      () =>
        verifyAndCreateOrderWithTransaction({
          db: mockDb.asFirestore(),
          authUser: buyer,
          body: {
            ...spoofedBody,
            clientRequestId: 'req_too_many',
            items: [{ productId: prod.id, variantId: 'var_l', quantity: 5 }]
          }
        }),
      (err: any) => err instanceof HttpAppError && err.status === 400
    );
  });

  // -------------------------------------------------------------------------
  // H3 & H4 : Transition atomique, verrouillage terminal, stock & private/metrics
  // -------------------------------------------------------------------------
  await test('H3 & H4. Transitions atomiques serveur : verrou terminal, stock sans double déduction & métriques Admin-only', async () => {
    assert.ok(
      /match \/private\/\{docId\}[\s\S]*allow create, update:[\s\S]*isAdmin\(\)/.test(rulesText),
      'private/metrics write doit être Admin-only'
    );
    assert.ok(
      rulesText.includes('!isTerminalOrderStatus(existing().status)') &&
        rulesText.includes('getAfter(/databases/$(database)/documents/stores/$(existing().storeId)/orders/$(existing().orderId)).data.status == incoming().status'),
      'orderTracking & orders doivent verrouiller les états terminaux et lier tracking à order'
    );

    const mockDb = new InMemoryAdminFirestore();
    const store = buildTestStore();
    const prod = buildTestProduct();
    mockDb.seedDoc(`stores/${store.id}`, store);
    mockDb.seedDoc(`stores/${store.id}/products/${prod.id}`, prod);

    const merchantA: ServerAuthActor = {
      uid: 'uid_merchant_a',
      email: 'merchant.a@togo.tg',
      emailVerified: true,
      isSuperAdmin: false
    };
    const merchantB: ServerAuthActor = {
      uid: 'uid_merchant_b',
      email: 'merchant.b@togo.tg',
      emailVerified: true,
      isSuperAdmin: false
    };
    const buyer: ServerAuthActor = {
      uid: 'uid_buyer_2',
      email: 'buyer2@togo.tg',
      emailVerified: true,
      isSuperAdmin: false
    };

    // Init private/metrics bloqué pour non-propriétaire
    await assert.rejects(
      () => initStorePrivateMetricsWithTransaction({ db: mockDb.asFirestore(), authUser: merchantB, storeId: store.id }),
      (err: any) => err instanceof HttpAppError && err.status === 403
    );

    const initMetrics = await initStorePrivateMetricsWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      storeId: store.id
    });
    assert.equal(initMetrics.totalOrders, 0);
    assert.equal(initMetrics.totalRevenueXOF, 0);

    // Créer commande (2 x var_m = 30 000 + 1500 livraison = 31 500)
    const created = await verifyAndCreateOrderWithTransaction({
      db: mockDb.asFirestore(),
      authUser: buyer,
      body: {
        storeId: store.id,
        clientRequestId: 'req_h4_1',
        customerInfo: { fullName: 'Client', phone: '+22890112233', city: 'Lomé', neighborhood: 'Bè' },
        items: [{ productId: prod.id, variantId: 'var_m', quantity: 2 }],
        deliveryMode: 'delivery',
        deliveryZoneId: 'z_lome'
      }
    });

    // Cross-merchant bloqué
    await assert.rejects(
      () =>
        transitionOrderStatusWithTransaction({
          db: mockDb.asFirestore(),
          authUser: merchantB,
          storeId: store.id,
          orderId: created.order.id,
          newStatus: 'confirmed'
        }),
      (err: any) => err instanceof HttpAppError && err.status === 403
    );

    // Transition invalide pending -> delivered bloquée
    await assert.rejects(
      () =>
        transitionOrderStatusWithTransaction({
          db: mockDb.asFirestore(),
          authUser: merchantA,
          storeId: store.id,
          orderId: created.order.id,
          newStatus: 'delivered'
        }),
      (err: any) => err instanceof HttpAppError && err.status === 400
    );

    // Confirmation -> réserve 2 unités de var_m (4 -> 2, reserved 0 -> 2)
    const confirmed = await transitionOrderStatusWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      storeId: store.id,
      orderId: created.order.id,
      newStatus: 'confirmed'
    });
    assert.equal(confirmed.order.stockReserved, true);
    let pAfter = mockDb.getDocSync(`stores/${store.id}/products/${prod.id}`)!;
    assert.equal(pAfter.variants[0].stockQuantity, 2);
    assert.equal(pAfter.variants[0].reservedQuantity, 2);
    assert.equal(mockDb.getDocSync(`orderTracking/${created.order.orderCode}`)?.status, 'confirmed');

    // Répéter confirmed interdit (400 auto-transition) -> aucune double réservation
    await assert.rejects(
      () =>
        transitionOrderStatusWithTransaction({
          db: mockDb.asFirestore(),
          authUser: merchantA,
          storeId: store.id,
          orderId: created.order.id,
          newStatus: 'confirmed'
        }),
      (err: any) => err instanceof HttpAppError && err.status === 400
    );

    // Livraison -> libère réserve et incrémente private/metrics une seule fois
    const delivered = await transitionOrderStatusWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      storeId: store.id,
      orderId: created.order.id,
      newStatus: 'delivered'
    });
    assert.equal(delivered.order.stockReserved, false);
    pAfter = mockDb.getDocSync(`stores/${store.id}/products/${prod.id}`)!;
    assert.equal(pAfter.variants[0].stockQuantity, 2);
    assert.equal(pAfter.variants[0].reservedQuantity, 0);

    const privAfter = mockDb.getDocSync(`stores/${store.id}/private/metrics`)!;
    assert.equal(privAfter.totalOrders, 1);
    assert.equal(privAfter.totalRevenueXOF, 31500);
    assert.equal(mockDb.getDocSync(`orderTracking/${created.order.orderCode}`)?.status, 'delivered');

    // Verrou terminal après delivered (409)
    await assert.rejects(
      () =>
        transitionOrderStatusWithTransaction({
          db: mockDb.asFirestore(),
          authUser: merchantA,
          storeId: store.id,
          orderId: created.order.id,
          newStatus: 'cancelled'
        }),
      (err: any) => err instanceof HttpAppError && err.status === 409
    );

    // Commande 2 : confirmed -> cancelled restaure stock sans toucher metrics
    const created2 = await verifyAndCreateOrderWithTransaction({
      db: mockDb.asFirestore(),
      authUser: buyer,
      body: {
        storeId: store.id,
        clientRequestId: 'req_h4_2',
        customerInfo: { fullName: 'Client 2', phone: '+22890112234', city: 'Lomé', neighborhood: 'Bè' },
        items: [{ productId: prod.id, variantId: 'var_m', quantity: 2 }],
        deliveryMode: 'pickup'
      }
    });
    await transitionOrderStatusWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      storeId: store.id,
      orderId: created2.order.id,
      newStatus: 'confirmed'
    });
    assert.equal(mockDb.getDocSync(`stores/${store.id}/products/${prod.id}`)!.variants[0].stockQuantity, 0);

    await transitionOrderStatusWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      storeId: store.id,
      orderId: created2.order.id,
      newStatus: 'cancelled',
      rejectionReason: 'Client absent'
    });
    const pRestored = mockDb.getDocSync(`stores/${store.id}/products/${prod.id}`)!;
    assert.equal(pRestored.variants[0].stockQuantity, 2);
    assert.equal(pRestored.variants[0].reservedQuantity, 0);
    assert.equal(mockDb.getDocSync(`stores/${store.id}/private/metrics`)!.totalOrders, 1);
  });

  // -------------------------------------------------------------------------
  // H5 : Anti-rejeu Mobile Money persistant & atomique (/paymentReferences/{refKey})
  // -------------------------------------------------------------------------
  await test('H5. Paiements Mobile Money : verrou persistant /paymentReferences, anti-rejeu & validation Admin atomique', async () => {
    assert.ok(rulesText.includes('match /paymentReferences/{refKey}'));
    assert.ok(/match \/subscriptionPayments\/\{paymentId\}[\s\S]*allow create:[\s\S]*isAdmin\(\);/.test(rulesText));

    const mockDb = new InMemoryAdminFirestore();
    const store = buildTestStore();
    mockDb.seedDoc(`stores/${store.id}`, store);

    const merchantA: ServerAuthActor = {
      uid: 'uid_merchant_a',
      email: 'merchant.a@togo.tg',
      emailVerified: true,
      isSuperAdmin: false
    };
    const merchantB: ServerAuthActor = {
      uid: 'uid_merchant_b',
      email: 'merchant.b@togo.tg',
      emailVerified: true,
      isSuperAdmin: false
    };
    const superAdmin: ServerAuthActor = {
      uid: 'uid_super_admin_dev',
      email: 'admin.dev@togo.tg',
      emailVerified: true,
      isSuperAdmin: true
    };

    // Proof URL malveillante refusée
    await assert.rejects(
      () =>
        submitSubscriptionPaymentWithTransaction({
          db: mockDb.asFirestore(),
          authUser: merchantA,
          body: {
            storeId: store.id,
            plan: 'starter',
            period: 'monthly',
            amountXOF: 1500,
            provider: 'moov_flooz',
            senderPhoneNumber: '99112233',
            transactionReference: 'FLZ.2026-7788',
            screenshotProofUrl: 'javascript:alert(1)'
          }
        }),
      (err: any) => err instanceof HttpAppError && err.status === 400
    );

    const subRes = await submitSubscriptionPaymentWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      body: {
        storeId: store.id,
        plan: 'starter',
        period: 'monthly',
        amountXOF: 1500,
        provider: 'moov_flooz',
        senderPhoneNumber: '99112233',
        transactionReference: ' flz . 2026 - 7788 ',
        screenshotProofUrl: '/api/media/receipt?id=dev/private/receipts/uid_merchant_a/store_sec_a/r1&fmt=png'
      },
      nowMs: 1_780_100_000_000
    });

    assert.equal(subRes.persisted, true);
    assert.equal(subRes.payment.transactionReference, 'FLZ.2026-7788');
    const expectedKey = hashPaymentReferenceKey('FLZ.2026-7788');
    const lockDoc = mockDb.getDocSync(`paymentReferences/${expectedKey}`);
    assert.ok(lockDoc, 'Verrou persistant /paymentReferences/{refKey} créé');
    assert.equal(lockDoc.status, 'submitted');
    assert.equal(mockDb.getDocSync(`stores/${store.id}`)?.subscription?.status, 'pending_verification');

    // Rejeu immédiat (espaces/casse différents) bloqué même sur autre instance / sans cache RAM (409)
    await assert.rejects(
      () =>
        submitSubscriptionPaymentWithTransaction({
          db: mockDb.asFirestore(),
          authUser: merchantA,
          body: {
            storeId: store.id,
            plan: 'starter',
            period: 'monthly',
            amountXOF: 1500,
            provider: 'moov_flooz',
            senderPhoneNumber: '99112233',
            transactionReference: 'FLZ.2026-7788',
            screenshotProofUrl: ''
          }
        }),
      (err: any) => err instanceof HttpAppError && err.status === 409
    );

    // Non-admin bloqué sur /api/payments/verify-admin-action (403)
    await assert.rejects(
      () =>
        processAdminPaymentActionWithTransaction({
          db: mockDb.asFirestore(),
          authUser: merchantB,
          paymentId: subRes.payment.id,
          action: 'approve'
        }),
      (err: any) => err instanceof HttpAppError && err.status === 403
    );

    // Approbation Super-Admin atomique
    const approveRes = await processAdminPaymentActionWithTransaction({
      db: mockDb.asFirestore(),
      authUser: superAdmin,
      paymentId: subRes.payment.id,
      action: 'approve',
      nowMs: 1_780_100_010_000
    });
    assert.equal(approveRes.persisted, true);
    assert.equal(mockDb.getDocSync(`subscriptionPayments/${subRes.payment.id}`)?.status, 'approved');
    assert.equal(mockDb.getDocSync(`paymentReferences/${expectedKey}`)?.status, 'approved');
    assert.equal(mockDb.getDocSync(`stores/${store.id}`)?.subscription?.plan, 'starter');
    assert.equal(mockDb.getDocSync(`stores/${store.id}`)?.subscription?.status, 'active');

    // Double approbation / retraitement refusé (409)
    await assert.rejects(
      () =>
        processAdminPaymentActionWithTransaction({
          db: mockDb.asFirestore(),
          authUser: superAdmin,
          paymentId: subRes.payment.id,
          action: 'reject',
          rejectionReason: 'Trop tard'
        }),
      (err: any) => err instanceof HttpAppError && err.status === 409
    );

    // Rejet puis resoumission autorisée
    const sub2 = await submitSubscriptionPaymentWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      body: {
        storeId: store.id,
        plan: 'business',
        period: 'monthly',
        amountXOF: 3000,
        provider: 'yas_mixx',
        senderPhoneNumber: '90112233',
        transactionReference: 'MIXX-2026-5500',
        screenshotProofUrl: ''
      }
    });
    await processAdminPaymentActionWithTransaction({
      db: mockDb.asFirestore(),
      authUser: superAdmin,
      paymentId: sub2.payment.id,
      action: 'reject',
      rejectionReason: 'Capture floue'
    });
    const mixxKey = hashPaymentReferenceKey('MIXX-2026-5500');
    assert.equal(mockDb.getDocSync(`paymentReferences/${mixxKey}`)?.status, 'rejected');

    // Après rejet légitime, le commerçant peut soumettre à nouveau avec preuve corrigée
    const resub2 = await submitSubscriptionPaymentWithTransaction({
      db: mockDb.asFirestore(),
      authUser: merchantA,
      body: {
        storeId: store.id,
        plan: 'business',
        period: 'monthly',
        amountXOF: 3000,
        provider: 'yas_mixx',
        senderPhoneNumber: '90112233',
        transactionReference: 'MIXX-2026-5500',
        screenshotProofUrl: 'https://res.cloudinary.com/demo/image/upload/v1/ok.png'
      }
    });
    assert.equal(resub2.payment.status, 'submitted');
  });

  // -------------------------------------------------------------------------
  // HTTP Express Server checks sur port éphémère
  // -------------------------------------------------------------------------
  const port = await new Promise<number>((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const a = s.address();
      if (!a || typeof a !== 'object') {
        s.close();
        reject(new Error('Port libre introuvable'));
        return;
      }
      const p = a.port;
      s.close((err) => (err ? reject(err) : resolve(p)));
    });
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  let proc: ChildProcess | null = null;
  try {
    proc = spawn(process.execPath, ['--experimental-strip-types', 'server.ts'], {
      env: { ...process.env, PORT: String(port), APP_ENV: 'development', NODE_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForHealth(baseUrl);

    await test('HTTP server.ts : /api/orders/transition et /api/stores/init-private-metrics refusent requêtes anonymes ou jetons forgés (401)', async () => {
      for (const ep of ['/api/orders/transition', '/api/stores/init-private-metrics']) {
        const rAnon = await fetch(`${baseUrl}${ep}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storeId: 'store_sec_a' })
        });
        assert.equal(rAnon.status, 401);

        const rBad = await fetch(`${baseUrl}${ep}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer bad.jwt.sig' },
          body: JSON.stringify({ storeId: 'store_sec_a' })
        });
        assert.equal(rBad.status, 401);
      }
    });
  } finally {
    if (proc && !proc.killed) {
      proc.kill('SIGTERM');
    }
  }

  console.log(`\n=== RÉSUMÉ TESTS H1-H5 : ${passed} réussis, ${failed} échoués ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error('Erreur critique suite H1-H5:', err);
  process.exit(1);
});
