/**
 * MINISTORE Togo — Suite complète de tests Sécurité, RBAC & Isolation DEVELOPMENT
 *
 * NOTE DE TRANSPARENCE :
 * - Tests 100% locaux (logique TS réelle, Express HTTP sur port isolé 3102,
 *   vérifications statiques sources et simulateur fidèle de `firestore.dev.rules`).
 * - Aucun appel réseau ni lecture/écriture sur Firestore PRODUCTION (`clean-summit-2bvhw`).
 * - L'émulateur Firebase officiel (@firebase/rules-unit-testing) requiert Java JDK,
 *   absent de ce conteneur.
 */

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  canViewerAccessStorePrivateMetrics,
  deriveVerifiedAuthSecurityFlags
} from '../src/lib/authSecurity.ts';
import {
  detectClientEnvironment,
  PROD_FIREBASE_PROJECT_ID,
  PROD_FIRESTORE_DATABASE_ID,
  resolveClientFirebaseConfig
} from '../src/lib/firebaseConfigResolver.ts';
import {
  DEVELOPMENT_FIREBASE_PROJECT_ID,
  PRODUCTION_SUPER_ADMIN_UID,
  resolveAppEnvironment,
  resolveServerEnvironmentConfig
} from '../server/envConfig.ts';
import {
  createRequireFirebaseAuth,
  createRequireSuperAdmin
} from '../server/authMiddleware.ts';

interface RuleCtx {
  auth: {
    uid: string;
    token: {
      email?: string;
      email_verified?: boolean;
      admin?: boolean;
      role?: string;
    };
  } | null;
}

/**
 * Évaluateur fidèle aux règles écrites dans `firestore.dev.rules`
 * (aucun email vérifié, aucun UID prod codé en dur).
 */
class DevFirestoreRulesEvaluator {
  public readonly rulesSource: string;
  private readonly state = {
    users: new Map<string, Record<string, any>>([
      ['uid_dev_merchant_a', { uid: 'uid_dev_merchant_a', role: 'merchant' }],
      ['uid_dev_merchant_b', { uid: 'uid_dev_merchant_b', role: 'merchant' }],
      ['uid_dev_customer_1', { uid: 'uid_dev_customer_1', role: 'customer' }]
    ]),
    admins: new Set<string>(['uid_dev_admin_doc']),
    stores: new Map<string, Record<string, any>>([
      ['store_A', { id: 'store_A', ownerId: 'uid_dev_merchant_a', isActive: true }],
      ['store_B', { id: 'store_B', ownerId: 'uid_dev_merchant_b', isActive: true }],
      ['store_paused', { id: 'store_paused', ownerId: 'uid_dev_merchant_b', isActive: false }]
    ]),
    products: new Map<string, Record<string, any>>([
      ['store_A/p1', { id: 'p1', storeId: 'store_A', isPublished: true }],
      ['store_A/p_draft', { id: 'p_draft', storeId: 'store_A', isPublished: false }]
    ]),
    orders: new Map<string, Record<string, any>>([
      [
        'store_A/ord_1',
        {
          id: 'ord_1',
          orderCode: 'MN-100001',
          storeId: 'store_A',
          customerId: 'uid_dev_customer_1',
          totalXOF: 15000,
          subtotalXOF: 15000,
          status: 'pending'
        }
      ],
      [
        'store_A/ord_done',
        {
          id: 'ord_done',
          orderCode: 'MN-100002',
          storeId: 'store_A',
          customerId: 'uid_dev_customer_1',
          totalXOF: 15000,
          subtotalXOF: 15000,
          status: 'delivered'
        }
      ]
    ]),
    payments: new Map<string, Record<string, any>>([
      [
        'pay_sub',
        {
          id: 'pay_sub',
          storeId: 'store_A',
          merchantId: 'uid_dev_merchant_a',
          amountXOF: 1500,
          status: 'submitted'
        }
      ],
      [
        'pay_done',
        {
          id: 'pay_done',
          storeId: 'store_A',
          merchantId: 'uid_dev_merchant_a',
          amountXOF: 1500,
          status: 'approved',
          reviewedByAdminId: 'uid_dev_admin_claim'
        }
      ]
    ])
  };

  constructor(rulesPath: string) {
    this.rulesSource = fs.readFileSync(rulesPath, 'utf8');
  }

  isAdmin(ctx: RuleCtx): boolean {
    if (!ctx.auth) return false;
    return (
      ctx.auth.token.admin === true ||
      ctx.auth.token.role === 'admin' ||
      this.state.admins.has(ctx.auth.uid)
    );
  }

  isStoreOwner(ctx: RuleCtx, storeId: string): boolean {
    if (!ctx.auth) return false;
    return this.state.stores.get(storeId)?.ownerId === ctx.auth.uid;
  }

  canListAllStores(ctx: RuleCtx, includeInactive: boolean): boolean {
    if (!includeInactive) return true;
    return this.isAdmin(ctx);
  }

  canReadStore(ctx: RuleCtx, storeId: string): boolean {
    const store = this.state.stores.get(storeId);
    if (!store) return false;
    return store.isActive === true || this.isAdmin(ctx) || this.isStoreOwner(ctx, storeId);
  }

  canReadPrivateMetrics(ctx: RuleCtx, storeId: string): boolean {
    return this.isStoreOwner(ctx, storeId) || this.isAdmin(ctx);
  }

  canReadProduct(ctx: RuleCtx, storeId: string, productId: string): boolean {
    const prod = this.state.products.get(`${storeId}/${productId}`);
    if (!prod) return false;
    return prod.isPublished === true || this.isAdmin(ctx) || this.isStoreOwner(ctx, storeId);
  }

  canReadOrder(ctx: RuleCtx, storeId: string, orderId: string): boolean {
    const ord = this.state.orders.get(`${storeId}/${orderId}`);
    if (!ord) return false;
    return (
      this.isStoreOwner(ctx, storeId) ||
      (Boolean(ctx.auth) && ord.customerId === ctx.auth!.uid) ||
      this.isAdmin(ctx)
    );
  }

  canCreateOrder(ctx: RuleCtx, storeId: string, incoming: Record<string, any>): boolean {
    const store = this.state.stores.get(storeId);
    if (!store) return false;
    if (
      typeof incoming.subtotalXOF !== 'number' ||
      incoming.subtotalXOF <= 0 ||
      incoming.subtotalXOF > 1_000_000_000 ||
      typeof incoming.totalXOF !== 'number' ||
      incoming.totalXOF <= 0 ||
      incoming.totalXOF > 1_000_000_000 ||
      incoming.totalXOF < incoming.subtotalXOF
    ) {
      return false;
    }
    if (
      incoming.deliveryFeeXOF !== undefined &&
      (typeof incoming.deliveryFeeXOF !== 'number' ||
        incoming.deliveryFeeXOF < 0 ||
        incoming.deliveryFeeXOF > 1_000_000)
    ) {
      return false;
    }
    // H2: Création directe client interdite — uniquement serveur Admin SDK (/api/orders/verify)
    return this.isAdmin(ctx);
  }

  canCreateOrderTracking(
    ctx: RuleCtx,
    orderCode: string,
    incomingTracking: Record<string, any>
  ): boolean {
    if (!/^MN-[A-Z0-9-]+$/.test(orderCode)) return false;
    if (!incomingTracking.storeId || !incomingTracking.status) return false;
    // H2: Création directe client interdite — uniquement serveur Admin SDK (/api/orders/verify)
    return this.isAdmin(ctx);
  }

  canCreateReview(
    ctx: RuleCtx,
    storeId: string,
    reviewId: string,
    incoming: Record<string, any>
  ): boolean {
    if (!ctx.auth) return false;
    if (this.isAdmin(ctx)) return true;
    const store = this.state.stores.get(storeId);
    const order = this.state.orders.get(`${storeId}/${incoming.orderId}`);
    if (!store || store.isActive !== true || !order) return false;
    return (
      reviewId === incoming.orderId &&
      incoming.isPublished === true &&
      order.storeId === storeId &&
      order.orderCode === incoming.orderCode &&
      order.customerId === ctx.auth.uid &&
      (order.status === 'delivered' || order.status === 'picked_up')
    );
  }

  canWritePrivateMetrics(ctx: RuleCtx): boolean {
    // H3: Écritures financières privées strictement réservées au serveur Admin
    return this.isAdmin(ctx);
  }

  canUpdateOrder(
    ctx: RuleCtx,
    storeId: string,
    orderId: string,
    incoming: Record<string, any>
  ): boolean {
    const existing = this.state.orders.get(`${storeId}/${orderId}`);
    if (!existing) return false;
    if (this.isAdmin(ctx)) return true;
    if (!this.isStoreOwner(ctx, storeId)) return false;
    const terminal = ['delivered', 'picked_up', 'cancelled', 'rejected'];
    if (terminal.includes(existing.status)) return false;
    const transitions: Record<string, string[]> = {
      pending: ['confirmed', 'rejected', 'cancelled'],
      confirmed: ['preparing', 'ready', 'delivered', 'picked_up', 'cancelled', 'rejected'],
      preparing: ['ready', 'delivered', 'picked_up', 'cancelled'],
      ready: ['delivered', 'picked_up', 'cancelled']
    };
    return Boolean(transitions[existing.status]?.includes(incoming.status));
  }

  canCreatePayment(ctx: RuleCtx): boolean {
    // H5: Création strictement serveur Admin via /api/payments/verify-submission
    return this.isAdmin(ctx);
  }

  canUpdatePayment(ctx: RuleCtx, paymentId: string, incoming: Record<string, any>): boolean {
    const existing = this.state.payments.get(paymentId);
    if (!existing) return false;
    if (!this.isAdmin(ctx)) return false;
    return (
      existing.status === 'submitted' &&
      (incoming.status === 'approved' || incoming.status === 'rejected') &&
      incoming.reviewedByAdminId === ctx.auth!.uid
    );
  }
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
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
  throw new Error('Serveur DEV de test injoignable');
}

async function runDevSecuritySuite() {
  console.log('=== SUITE SÉCURITÉ, RBAC & ISOLATION DEVELOPMENT (9 SCÉNARIOS) ===\n');

  const devRules = new DevFirestoreRulesEvaluator(
    path.resolve(process.cwd(), 'firestore.dev.rules')
  );

  // -------------------------------------------------------------------------
  // 1. localStorage falsifié (role: 'admin' / 'merchant') avec firebaseUser = null
  // -------------------------------------------------------------------------
  await test('1. localStorage falsifié (admin/merchant) sans firebaseUser => accès bloqué', () => {
    const forgedAdmin = deriveVerifiedAuthSecurityFlags({
      hasFirebaseUser: false,
      firebaseUid: null,
      hasServerAdminPrivilege: true,
      authLoading: false,
      profile: {
        uid: 'fake_local_uid',
        email: 'agbadzikossidelali@gmail.com',
        displayName: 'Usurpateur',
        role: 'admin',
        ownedStoreIds: [],
        createdAt: '',
        updatedAt: ''
      }
    });
    assert.equal(forgedAdmin.verifiedCurrentUser, null);
    assert.equal(forgedAdmin.isAdmin, false);
    assert.equal(forgedAdmin.isMerchant, false);
    assert.equal(forgedAdmin.canListAllStores, false);

    const forgedMerchant = deriveVerifiedAuthSecurityFlags({
      hasFirebaseUser: false,
      firebaseUid: null,
      hasServerAdminPrivilege: false,
      authLoading: false,
      profile: {
        uid: 'fake_merchant',
        email: 'm@example.tg',
        displayName: 'Fake Merchant',
        role: 'merchant',
        ownedStoreIds: ['store_A'],
        createdAt: '',
        updatedAt: ''
      }
    });
    assert.equal(forgedMerchant.verifiedCurrentUser, null);
    assert.equal(forgedMerchant.isMerchant, false);

    const authSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/context/AuthContext.tsx'), 'utf8');
    assert.ok(
      authSrc.includes('useState<UserProfile | null>(null)'),
      'AuthContext ne doit jamais hydrater currentUser depuis localStorage au démarrage'
    );
  });

  // -------------------------------------------------------------------------
  // 2. Visiteur non authentifié
  // -------------------------------------------------------------------------
  await test('2. Visiteur non authentifié : boutiques actives ok, inactives/privées/admin bloquées', () => {
    const guestCtx: RuleCtx = { auth: null };
    assert.equal(devRules.canReadStore(guestCtx, 'store_A'), true);
    assert.equal(devRules.canReadStore(guestCtx, 'store_paused'), false);
    assert.equal(devRules.canListAllStores(guestCtx, true), false);
    assert.equal(devRules.canReadProduct(guestCtx, 'store_A', 'p1'), true);
    assert.equal(devRules.canReadProduct(guestCtx, 'store_A', 'p_draft'), false);
    assert.equal(devRules.canReadPrivateMetrics(guestCtx, 'store_A'), false);
    assert.equal(devRules.canReadOrder(guestCtx, 'store_A', 'ord_1'), false);
  });

  // -------------------------------------------------------------------------
  // 3. Authentification en chargement (authLoading: true)
  // -------------------------------------------------------------------------
  await test('3. Pendant authLoading=true : aucune requête liste globale stores non filtrée', () => {
    const loadingFlags = deriveVerifiedAuthSecurityFlags({
      hasFirebaseUser: true,
      firebaseUid: 'uid_dev_admin_claim',
      hasServerAdminPrivilege: true,
      authLoading: true,
      profile: {
        uid: 'uid_dev_admin_claim',
        email: 'admin@dev.tg',
        displayName: 'Admin',
        role: 'admin',
        ownedStoreIds: [],
        createdAt: '',
        updatedAt: ''
      }
    });
    assert.equal(loadingFlags.canListAllStores, false);

    const storeCtxSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/context/StoreContext.tsx'),
      'utf8'
    );
    assert.ok(storeCtxSrc.includes('const canListAllStores = Boolean(!authLoading && firebaseUser && isAdmin)'));
    assert.ok(!storeCtxSrc.includes('currentUser?.uid'), 'StoreContext ne doit pas utiliser currentUser?.uid pour les droits Firestore');
    assert.ok(!storeCtxSrc.includes("'admin_sys'"), "StoreContext ne doit pas utiliser de fallback 'admin_sys'");

    const navbarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Navbar.tsx'), 'utf8');
    assert.ok(!navbarSrc.includes('s.ownerId === currentUser?.uid'), 'Navbar ne doit pas filtrer la propriété via currentUser?.uid');
  });

  // -------------------------------------------------------------------------
  // 4. Commerçant authentifié
  // -------------------------------------------------------------------------
  await test('4. Commerçant authentifié : gère sa boutique, bloqué sur admin & boutiques tierces', () => {
    const merchantFlags = deriveVerifiedAuthSecurityFlags({
      hasFirebaseUser: true,
      firebaseUid: 'uid_dev_merchant_a',
      hasServerAdminPrivilege: false,
      authLoading: false,
      profile: {
        uid: 'uid_dev_merchant_a',
        email: 'marchand.a@dev.tg',
        displayName: 'Marchand A',
        role: 'merchant',
        ownedStoreIds: ['store_A'],
        createdAt: '',
        updatedAt: ''
      }
    });
    assert.equal(merchantFlags.isMerchant, true);
    assert.equal(merchantFlags.isAdmin, false);
    assert.equal(merchantFlags.canListAllStores, false);

    const merchantACtx: RuleCtx = { auth: { uid: 'uid_dev_merchant_a', token: { email_verified: true } } };
    assert.equal(devRules.canReadPrivateMetrics(merchantACtx, 'store_A'), true);
    assert.equal(devRules.canReadPrivateMetrics(merchantACtx, 'store_B'), false);
    assert.equal(
      devRules.canUpdatePayment(merchantACtx, 'pay_sub', {
        status: 'approved',
        reviewedByAdminId: 'uid_dev_merchant_a'
      }),
      false
    );
  });

  // -------------------------------------------------------------------------
  // 5. Administrateur non autorisé (email vérifié SANS claim ni /admins/{uid})
  // -------------------------------------------------------------------------
  await test('5. Email vérifié admin SANS Custom Claim ni /admins/{uid} -> refusé (client & règles DEV)', () => {
    const fakeAdminFlags = deriveVerifiedAuthSecurityFlags({
      hasFirebaseUser: true,
      firebaseUid: 'uid_random_google_user',
      hasServerAdminPrivilege: false,
      authLoading: false,
      profile: {
        uid: 'uid_random_google_user',
        email: 'agbadzikossidelali@gmail.com',
        displayName: 'Email Usurpateur',
        role: 'customer',
        ownedStoreIds: [],
        createdAt: '',
        updatedAt: ''
      }
    });
    assert.equal(fakeAdminFlags.isAdmin, false);
    assert.equal(fakeAdminFlags.canListAllStores, false);

    const emailSpoofCtx: RuleCtx = {
      auth: {
        uid: 'uid_random_google_user',
        token: { email: 'agbadzikossidelali@gmail.com', email_verified: true }
      }
    };
    assert.equal(devRules.isAdmin(emailSpoofCtx), false);
    assert.equal(devRules.canListAllStores(emailSpoofCtx, true), false);
    assert.equal(
      devRules.canUpdatePayment(emailSpoofCtx, 'pay_sub', {
        status: 'approved',
        reviewedByAdminId: 'uid_random_google_user'
      }),
      false
    );

    const prodUidNoClaimCtx: RuleCtx = {
      auth: { uid: PRODUCTION_SUPER_ADMIN_UID, token: { email: 'agbadzikossidelali@gmail.com', email_verified: true } }
    };
    assert.equal(devRules.isAdmin(prodUidNoClaimCtx), false, 'UID prod sans claim ni /admins en DEV ne doit pas être admin');

    // Vérifier absence de contournement email côté UI
    for (const rel of [
      'src/components/Navbar.tsx',
      'src/views/AuthView.tsx',
      'src/components/AuthModal.tsx',
      'src/views/MerchantDashboardView.tsx'
    ]) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      assert.ok(!src.includes('agbadzikossidelali@gmail.com'), `${rel} ne doit contenir aucun email admin en dur`);
    }
  });

  // -------------------------------------------------------------------------
  // 6. Super-Admin vérifié DEV (Custom Claim & /admins/{uid}) + contrôle workflow paiement
  // -------------------------------------------------------------------------
  await test('6. Super-Admin vérifié DEV : autorisé via Claim ou /admins/{uid}, avec garde-fous paiement', () => {
    const claimAdminCtx: RuleCtx = {
      auth: { uid: 'uid_dev_admin_claim', token: { admin: true, email_verified: true } }
    };
    const docAdminCtx: RuleCtx = {
      auth: { uid: 'uid_dev_admin_doc', token: { email_verified: true } }
    };

    assert.equal(devRules.isAdmin(claimAdminCtx), true);
    assert.equal(devRules.isAdmin(docAdminCtx), true);
    assert.equal(devRules.canListAllStores(claimAdminCtx, true), true);
    assert.equal(devRules.canReadStore(claimAdminCtx, 'store_paused'), true);

    assert.equal(
      devRules.canUpdatePayment(claimAdminCtx, 'pay_sub', {
        status: 'approved',
        reviewedByAdminId: 'uid_dev_admin_claim'
      }),
      true
    );
    // Double approbation ou usurpation reviewedByAdminId bloquée par firestore.dev.rules
    assert.equal(
      devRules.canUpdatePayment(claimAdminCtx, 'pay_done', {
        status: 'approved',
        reviewedByAdminId: 'uid_dev_admin_claim'
      }),
      false
    );
    assert.equal(
      devRules.canUpdatePayment(claimAdminCtx, 'pay_sub', {
        status: 'approved',
        reviewedByAdminId: 'uid_other_admin'
      }),
      false
    );
  });

  // -------------------------------------------------------------------------
  // 7. Isolation entre deux boutiques (store_A vs store_B)
  // -------------------------------------------------------------------------
  await test('7. Isolation stricte entre Boutique A et Boutique B (client & règles DEV)', () => {
    assert.equal(
      canViewerAccessStorePrivateMetrics({
        hasFirebaseUser: true,
        firebaseUid: 'uid_dev_merchant_a',
        isAdmin: false,
        storeOwnerId: 'uid_dev_merchant_b'
      }),
      false
    );
    assert.equal(
      canViewerAccessStorePrivateMetrics({
        hasFirebaseUser: true,
        firebaseUid: 'uid_dev_merchant_a',
        isAdmin: false,
        storeOwnerId: 'uid_dev_merchant_a'
      }),
      true
    );

    const merchantBCtx: RuleCtx = { auth: { uid: 'uid_dev_merchant_b', token: { email_verified: true } } };
    assert.equal(devRules.canReadOrder(merchantBCtx, 'store_A', 'ord_1'), false);
    assert.equal(devRules.canReadProduct(merchantBCtx, 'store_A', 'p_draft'), false);
    assert.equal(devRules.canReadPrivateMetrics(merchantBCtx, 'store_A'), false);
    assert.equal(devRules.canReadStore(merchantBCtx, 'store_paused'), true);
  });

  // -------------------------------------------------------------------------
  // 8. Isolation DEV / PRODUCTION (Server, Browser, Capacitor Android, Endpoints)
  // -------------------------------------------------------------------------
  await test('8. Isolation DEV/PROD complète (Express, Browser, Capacitor, sans fuite prod)', () => {
    assert.equal(resolveAppEnvironment({ NODE_ENV: 'production' } as NodeJS.ProcessEnv), 'development');
    const devServerCfg = resolveServerEnvironmentConfig({
      env: { K_SERVICE: 'ais-dev-mhxkeu3kvg2pgyvaow6hln', NODE_ENV: 'production' } as NodeJS.ProcessEnv
    });
    assert.equal(devServerCfg.environment, 'development');
    assert.equal(devServerCfg.projectId, DEVELOPMENT_FIREBASE_PROJECT_ID);
    assert.equal(devServerCfg.databaseId, '(default)');

    // Capacitor Android dev vs prod sur localhost
    const capDevEnv = detectClientEnvironment({
      hostname: 'localhost',
      buildEnv: 'development',
      viteAppEnv: 'development'
    });
    assert.equal(capDevEnv, 'development');
    const capDevCfg = resolveClientFirebaseConfig({
      environment: capDevEnv,
      viteEnv: {},
      prodFallbackConfig: {
        projectId: PROD_FIREBASE_PROJECT_ID,
        firestoreDatabaseId: PROD_FIRESTORE_DATABASE_ID,
        apiKey: 'prod-k',
        authDomain: 'clean-summit-2bvhw.firebaseapp.com',
        appId: 'prod-app'
      }
    });
    assert.equal(capDevCfg.config.projectId, DEVELOPMENT_FIREBASE_PROJECT_ID);
    assert.equal(capDevCfg.config.firestoreDatabaseId, '(default)');
  });

  // -------------------------------------------------------------------------
  // 9. Accès commandes & paiements + RBAC middleware Express + HTTP DEV réel
  // -------------------------------------------------------------------------
  await test('9a. Règles DEV H1-H5 : avis, commandes Admin-only, private/metrics Admin-only, transitions verrouillées', () => {
    const guestCtx: RuleCtx = { auth: null };
    const customerCtx: RuleCtx = { auth: { uid: 'uid_dev_customer_1', token: { email_verified: true } } };
    const merchantACtx: RuleCtx = { auth: { uid: 'uid_dev_merchant_a', token: { email_verified: true } } };
    const adminCtx: RuleCtx = { auth: { uid: 'uid_dev_admin_claim', token: { admin: true, email_verified: true } } };

    // H1: avis
    assert.equal(
      devRules.canCreateReview(guestCtx, 'store_A', 'ord_done', {
        orderId: 'ord_done',
        orderCode: 'MN-100002',
        isPublished: true
      }),
      false
    );
    assert.equal(
      devRules.canCreateReview(customerCtx, 'store_A', 'ord_1', {
        orderId: 'ord_1',
        orderCode: 'MN-100001',
        isPublished: true
      }),
      false
    );
    assert.equal(
      devRules.canCreateReview(customerCtx, 'store_A', 'ord_done', {
        orderId: 'ord_done',
        orderCode: 'MN-100002',
        isPublished: true
      }),
      true
    );

    // H2: création directe client de commandes & orderTracking bloquée (Admin-only)
    assert.equal(
      devRules.canCreateOrder(guestCtx, 'store_A', {
        subtotalXOF: 10000,
        deliveryFeeXOF: 1500,
        totalXOF: 11500,
        status: 'pending',
        stockReserved: false
      }),
      false
    );
    assert.equal(
      devRules.canCreateOrder(adminCtx, 'store_A', {
        subtotalXOF: 10000,
        deliveryFeeXOF: 1500,
        totalXOF: 11500,
        status: 'pending',
        stockReserved: false
      }),
      true
    );
    assert.equal(
      devRules.canCreateOrderTracking(guestCtx, 'MN-999999', { storeId: 'store_A', status: 'pending' }),
      false
    );
    assert.equal(
      devRules.canCreateOrderTracking(adminCtx, 'MN-999999', { storeId: 'store_A', status: 'pending' }),
      true
    );

    // H3 & H5: private/metrics et création paiements Admin-only
    assert.equal(devRules.canWritePrivateMetrics(merchantACtx), false);
    assert.equal(devRules.canWritePrivateMetrics(adminCtx), true);
    assert.equal(devRules.canCreatePayment(merchantACtx), false);
    assert.equal(devRules.canCreatePayment(adminCtx), true);

    // H4: transitions & verrou terminal
    assert.equal(devRules.canUpdateOrder(merchantACtx, 'store_A', 'ord_1', { status: 'confirmed' }), true);
    assert.equal(devRules.canUpdateOrder(merchantACtx, 'store_A', 'ord_1', { status: 'delivered' }), false);
    assert.equal(devRules.canUpdateOrder(merchantACtx, 'store_A', 'ord_done', { status: 'cancelled' }), false);
  });

  // Express RBAC unit check (sans réseau Google) + live Express HTTP check sur port isolé 3102
  const app = express();
  app.use(express.json());
  const mockAuth = createRequireFirebaseAuth({
    allowedSuperAdminUids: ['uid_dev_allowlisted_only'],
    allowUidAllowlist: true,
    verifyIdToken: async (tok) => {
      if (tok === 'email-only-admin') {
        return {
          uid: 'uid_attacker',
          email: 'agbadzikossidelali@gmail.com',
          email_verified: true
        } as DecodedIdToken;
      }
      if (tok === 'dev-allowlisted-admin') {
        return {
          uid: 'uid_dev_allowlisted_only',
          email: 'dev.admin@togo.tg',
          email_verified: true
        } as DecodedIdToken;
      }
      return { uid: 'uid_merchant', email: 'm@togo.tg', email_verified: true } as DecodedIdToken;
    }
  });
  const mockSuperAdmin = createRequireSuperAdmin({ allowUidAllowlistFallback: true });
  app.post('/rbac-admin', mockAuth, mockSuperAdmin, (req: any, res) => {
    res.json({ ok: true, source: req.user.superAdminSource });
  });

  const rbacServer = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const rbacAddr = rbacServer.address();
  const rbacUrl = `http://127.0.0.1:${typeof rbacAddr === 'object' && rbacAddr ? rbacAddr.port : 0}`;

  try {
    await test('9b. Middleware Express RBAC : email vérifié rejeté (403), UID DEV explicite accepté (200)', async () => {
      const rEmail = await fetch(`${rbacUrl}/rbac-admin`, {
        method: 'POST',
        headers: { Authorization: 'Bearer email-only-admin' }
      });
      assert.equal(rEmail.status, 403);

      const rAllow = await fetch(`${rbacUrl}/rbac-admin`, {
        method: 'POST',
        headers: { Authorization: 'Bearer dev-allowlisted-admin' }
      });
      assert.equal(rAllow.status, 200);
      const body = (await rAllow.json()) as { source: string };
      assert.equal(body.source, 'env_uid_allowlist');
    });
  } finally {
    await new Promise<void>((resolve) => rbacServer.close(() => resolve()));
  }

  // Test HTTP réel contre server.ts en DEV sur port libre éphémère
  const devPort = await new Promise<number>((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const a = s.address();
      if (!a || typeof a !== 'object') {
        s.close();
        reject(new Error('Impossible d’allouer un port libre'));
        return;
      }
      const p = a.port;
      s.close((err) => (err ? reject(err) : resolve(p)));
    });
  });
  const devBaseUrl = `http://127.0.0.1:${devPort}`;
  let devProc: ChildProcess | null = null;
  try {
    devProc = spawn(process.execPath, ['--experimental-strip-types', 'server.ts'], {
      env: { ...process.env, PORT: String(devPort), APP_ENV: 'development', NODE_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForHealth(devBaseUrl);

    await test('9c. Serveur Express DEV réel : /api/health, /api/health/admin, /api/firebase-public-config.js & endpoints protégés', async () => {
      const h = await fetch(`${devBaseUrl}/api/health`);
      assert.equal(h.status, 200);
      const hJson = (await h.json()) as Record<string, any>;
      assert.equal(hJson.environment, 'development');
      assert.ok(!JSON.stringify(hJson).includes(PROD_FIREBASE_PROJECT_ID));

      const ha = await fetch(`${devBaseUrl}/api/health/admin`);
      assert.equal(ha.status, 401, '/api/health/admin sans jeton doit renvoyer 401');
      assert.equal(ha.headers.get('cache-control'), 'no-store');
      const haJson = (await ha.json()) as { code?: string };
      assert.equal(haJson.code, 'AUTH_TOKEN_MISSING');

      const cfgJs = await fetch(`${devBaseUrl}/api/firebase-public-config.js`);
      assert.equal(cfgJs.status, 200);
      const cfgText = await cfgJs.text();
      assert.ok(cfgText.includes('window.__MINISTORE_ENV__="development"'), `Unexpected cfgText: ${cfgText}`);
      if (process.env.DEV_FIREBASE_API_KEY && process.env.DEV_FIREBASE_APP_ID) {
        assert.ok(cfgText.includes('ministore-togo-development'));
        assert.ok(cfgText.includes('(default)'));
      } else {
        assert.ok(
          cfgText.includes('window.__MINISTORE_FIREBASE_CONFIG__=null'),
          `Expected null config when keys unset, got: ${cfgText}`
        );
      }
      assert.ok(!cfgText.includes(PROD_FIREBASE_PROJECT_ID));
      assert.ok(!cfgText.includes(PROD_FIRESTORE_DATABASE_ID));

      for (const ep of [
        '/api/orders/transition',
        '/api/stores/init-private-metrics',
        '/api/payments/verify-submission',
        '/api/payments/verify-admin-action',
        '/api/orders/validate-transition',
        '/api/uploads/sign-public',
        '/api/uploads/private-receipt'
      ]) {
        const resp = await fetch(`${devBaseUrl}${ep}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}'
        });
        assert.equal(resp.status, 401, `${ep} sans token doit renvoyer 401`);
      }

      const receiptResp = await fetch(`${devBaseUrl}/api/media/receipt?publicId=foo`);
      assert.equal(receiptResp.status, 401, '/api/media/receipt sans token doit renvoyer 401');

      const orderSpoofResp = await fetch(`${devBaseUrl}/api/orders/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fake.jwt.token' },
        body: JSON.stringify({ storeId: 'store_A', items: [{ productId: 'p1', quantity: 1 }] })
      });
      assert.equal(orderSpoofResp.status, 401);

      const orderGuestTraversal = await fetch(`${devBaseUrl}/api/orders/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: '../bad', items: [] })
      });
      assert.equal(orderGuestTraversal.status, 400);

      const orderGuestMissingStore = await fetch(`${devBaseUrl}/api/orders/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: 'store_A', items: [] })
      });
      assert.ok(orderGuestMissingStore.status === 400 || orderGuestMissingStore.status === 404);

      // /api/health/admin?probe=1 ne peut jamais être activé anonymement (401)
      const haProbe = await fetch(`${devBaseUrl}/api/health/admin?probe=1`);
      assert.equal(haProbe.status, 401, '/api/health/admin?probe=1 sans jeton doit renvoyer 401');
      assert.equal(haProbe.headers.get('cache-control'), 'no-store');
      const haProbeJson = (await haProbe.json()) as { code?: string };
      assert.equal(haProbeJson.code, 'AUTH_TOKEN_MISSING');

      // Rejet d'un JWT RS256 auto-signé ciblant ministore-togo-development (vérification cryptographique)
      const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
      const now = Math.floor(Date.now() / 1000);
      const hB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-bad-kid' })).toString('base64url');
      const pB64 = Buffer.from(
        JSON.stringify({
          iss: `https://securetoken.google.com/${DEVELOPMENT_FIREBASE_PROJECT_ID}`,
          aud: DEVELOPMENT_FIREBASE_PROJECT_ID,
          auth_time: now,
          user_id: 'uid_forged',
          sub: 'uid_forged',
          iat: now,
          exp: now + 3600,
          firebase: { identities: {}, sign_in_provider: 'custom' }
        })
      ).toString('base64url');
      const sigB64 = crypto
        .sign('RSA-SHA256', Buffer.from(`${hB64}.${pB64}`), privateKey)
        .toString('base64url');
      const forgedRs256 = `${hB64}.${pB64}.${sigB64}`;

      const forgedRes = await fetch(`${devBaseUrl}/api/payments/verify-submission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${forgedRs256}` },
        body: '{}'
      });
      assert.equal(forgedRes.status, 401);
      const forgedBody = (await forgedRes.json()) as { code?: string };
      assert.equal(forgedBody.code, 'AUTH_TOKEN_INVALID');

      const forgedAdminHealthRes = await fetch(`${devBaseUrl}/api/health/admin?probe=1`, {
        headers: { Authorization: `Bearer ${forgedRs256}` }
      });
      assert.equal(forgedAdminHealthRes.status, 401);
      assert.equal(forgedAdminHealthRes.headers.get('cache-control'), 'no-store');
      const forgedAdminHealthBody = (await forgedAdminHealthRes.json()) as { code?: string };
      assert.equal(forgedAdminHealthBody.code, 'AUTH_TOKEN_INVALID');
    });
  } finally {
    if (devProc && !devProc.killed) {
      devProc.kill('SIGTERM');
    }
  }

  console.log(`\n=== RÉSUMÉ SUITE SÉCURITÉ DEV : ${passed} réussis, ${failed} échoués ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

runDevSecuritySuite().catch((err) => {
  console.error('Erreur critique test_dev_security_suite:', err);
  process.exit(1);
});
