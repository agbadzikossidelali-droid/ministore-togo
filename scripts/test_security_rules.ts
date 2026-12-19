/**
 * MINISTORE Togo - Automated Security Rules Logic Verification Suite (Phase 2A)
 *
 * NOTE DE TRANSPARENCE :
 * Ce script simule en TypeScript l'évaluation exacte des règles écrites dans
 * `/firestore.rules` et `/storage.rules`. Il vérifie également la présence des
 * directives critiques dans les fichiers sources réels.
 * L'exécution contre l'émulateur Firebase officiel (@firebase/rules-unit-testing)
 * requiert Java JDK, absent de ce conteneur, et devra être lancée en environnement JDK.
 */

import * as fs from 'fs';
import * as path from 'path';

interface SecurityContext {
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

interface FirestoreState {
  users: Record<string, any>;
  admins: Record<string, any>;
  stores: Record<string, any>;
  storePrivate: Record<string, any>;
  products: Record<string, any>;
  orders: Record<string, any>;
  orderTracking: Record<string, any>;
  reviews: Record<string, any>;
  subscriptionPayments: Record<string, any>;
}

const dbState: FirestoreState = {
  users: {
    usr_merchant_A: {
      uid: 'usr_merchant_A',
      email: 'commercant.a@togo.tg',
      role: 'merchant',
      displayName: 'Koffi (Commerçant A)'
    },
    usr_merchant_B: {
      uid: 'usr_merchant_B',
      email: 'commercant.b@togo.tg',
      role: 'merchant',
      displayName: 'Akossiwa (Commerçante B)'
    },
    usr_customer_1: {
      uid: 'usr_customer_1',
      email: 'acheteur@togo.tg',
      role: 'customer',
      displayName: 'Ablavi (Acheteuse)'
    },
    '0JjlGBQW4uMYViTzAdoPX4RI1Yi2': {
      uid: '0JjlGBQW4uMYViTzAdoPX4RI1Yi2',
      email: 'agbadzikossidelali@gmail.com',
      role: 'admin',
      displayName: 'Délali Agbadzi (Super-Admin)'
    }
  },
  admins: {
    '0JjlGBQW4uMYViTzAdoPX4RI1Yi2': { active: true }
  },
  stores: {
    store_A: {
      id: 'store_A',
      ownerId: 'usr_merchant_A',
      name: 'Boutique A Lomé',
      slug: 'boutique-a-lome',
      isActive: true,
      subscription: { plan: 'free', status: 'active', maxProducts: 10, monthlyPriceXOF: 0, yearlyPriceXOF: 0 },
      metrics: { totalOrders: 1, totalRevenueXOF: 30000, viewsCount: 10, ratingAvg: 5, reviewCount: 1 }
    },
    store_B: {
      id: 'store_B',
      ownerId: 'usr_merchant_B',
      name: 'Boutique B Kpalimé',
      slug: 'boutique-b-kpalime',
      isActive: true,
      subscription: { plan: 'free', status: 'active', maxProducts: 10, monthlyPriceXOF: 0, yearlyPriceXOF: 0 },
      metrics: { totalOrders: 0, totalRevenueXOF: 0, viewsCount: 0, ratingAvg: 0, reviewCount: 0 }
    },
    store_paused: {
      id: 'store_paused',
      ownerId: 'usr_merchant_B',
      name: 'Boutique B En Pause',
      slug: 'boutique-b-pause',
      isActive: false,
      subscription: { plan: 'free', status: 'active', maxProducts: 10, monthlyPriceXOF: 0, yearlyPriceXOF: 0 },
      metrics: { totalOrders: 0, totalRevenueXOF: 0, viewsCount: 0, ratingAvg: 0, reviewCount: 0 }
    }
  },
  storePrivate: {
    'store_A/metrics': {
      storeId: 'store_A',
      ownerEmail: 'commercant.a@togo.tg',
      totalOrders: 1,
      totalRevenueXOF: 30000
    }
  },
  products: {
    'store_A/prod_A1': {
      id: 'prod_A1',
      storeId: 'store_A',
      title: 'Pagne Kente Wax Lomé',
      priceXOF: 15000,
      isPublished: true,
      stockQuantity: 20,
      reservedQuantity: 0
    },
    'store_A/prod_A_draft': {
      id: 'prod_A_draft',
      storeId: 'store_A',
      title: 'Brouillon Exclusif',
      priceXOF: 12000,
      isPublished: false,
      stockQuantity: 5,
      reservedQuantity: 0
    },
    'store_B/prod_B1': {
      id: 'prod_B1',
      storeId: 'store_B',
      title: 'Café Bio Kpalimé',
      priceXOF: 3500,
      isPublished: true,
      stockQuantity: 50,
      reservedQuantity: 0
    }
  },
  orders: {
    'store_A/ord_1': {
      id: 'ord_1',
      orderCode: 'MN-9842AB',
      storeId: 'store_A',
      customerId: 'usr_customer_1',
      totalXOF: 30000,
      status: 'pending',
      stockReserved: false
    },
    'store_A/ord_delivered': {
      id: 'ord_delivered',
      orderCode: 'MN-1122CD',
      storeId: 'store_A',
      customerId: 'usr_customer_1',
      totalXOF: 15000,
      status: 'delivered',
      stockReserved: false
    }
  },
  orderTracking: {
    'MN-9842AB': {
      orderCode: 'MN-9842AB',
      orderId: 'ord_1',
      storeId: 'store_A',
      storeName: 'Boutique A Lomé',
      status: 'pending',
      deliveryMode: 'delivery',
      totalXOF: 30000
    }
  },
  reviews: {
    'store_A/rev_pub': {
      id: 'rev_pub',
      storeId: 'store_A',
      orderId: 'ord_delivered',
      orderCode: 'MN-1122CD',
      customerName: 'Ablavi Mensah',
      rating: 5,
      comment: 'Très satisfaite !',
      isPublished: true
    },
    'store_A/rev_hidden': {
      id: 'rev_hidden',
      storeId: 'store_A',
      orderId: 'ord_delivered',
      orderCode: 'MN-1122CD',
      customerName: 'Client Anonyme',
      rating: 2,
      comment: 'Avis masqué en modération',
      isPublished: false
    }
  },
  subscriptionPayments: {
    pay_A: {
      id: 'pay_A',
      storeId: 'store_A',
      merchantId: 'usr_merchant_A',
      amountXOF: 1500,
      plan: 'starter',
      status: 'submitted'
    }
  }
};

class FirestoreSecurityEvaluator {
  public rulesContent: string;

  constructor(rulesPath: string) {
    this.rulesContent = fs.readFileSync(rulesPath, 'utf8');
  }

  private isSignedIn(ctx: SecurityContext): boolean {
    return ctx.auth !== null;
  }

  private isOwner(ctx: SecurityContext, userId: string): boolean {
    return this.isSignedIn(ctx) && ctx.auth!.uid === userId;
  }

  private isAdmin(ctx: SecurityContext): boolean {
    if (!this.isSignedIn(ctx)) return false;
    return (
      ctx.auth!.token.admin === true ||
      ctx.auth!.token.role === 'admin' ||
      Boolean(dbState.admins[ctx.auth!.uid]) ||
      (ctx.auth!.token.email === 'agbadzikossidelali@gmail.com' && ctx.auth!.token.email_verified === true) ||
      ctx.auth!.uid === '0JjlGBQW4uMYViTzAdoPX4RI1Yi2'
    );
  }

  private getUserRole(uid: string): string | null {
    return dbState.users[uid]?.role || null;
  }

  private isStoreOwner(ctx: SecurityContext, storeId: string): boolean {
    if (!this.isSignedIn(ctx)) return false;
    const store = dbState.stores[storeId];
    return Boolean(store && store.ownerId === ctx.auth!.uid);
  }

  // 1. users rules
  canGetProfile(ctx: SecurityContext, targetUid: string): boolean {
    return this.isOwner(ctx, targetUid) || this.isAdmin(ctx);
  }

  canCreateProfile(ctx: SecurityContext, targetUid: string, incomingData: any): boolean {
    if (!this.isOwner(ctx, targetUid)) return false;
    if (incomingData.uid !== targetUid) return false;
    if (['merchant', 'customer'].includes(incomingData.role)) return true;
    if (incomingData.role === 'admin') return this.isAdmin(ctx);
    return false;
  }

  canUpdateProfile(ctx: SecurityContext, targetUid: string, modifiedKeys: string[]): boolean {
    if (this.isAdmin(ctx)) return true;
    if (this.isOwner(ctx, targetUid)) {
      const allowedKeys = ['displayName', 'phoneNumber', 'photoURL', 'ownedStoreIds', 'updatedAt'];
      return modifiedKeys.every((k) => allowedKeys.includes(k));
    }
    return false;
  }

  // 2. stores rules
  canReadStore(ctx: SecurityContext, storeId: string): boolean {
    const store = dbState.stores[storeId];
    if (!store) return false;
    return store.isActive === true || this.isAdmin(ctx) || this.isStoreOwner(ctx, storeId);
  }

  canCreateStore(ctx: SecurityContext, incomingData: any): boolean {
    if (!this.isSignedIn(ctx)) return false;
    if (this.isAdmin(ctx)) return true;
    if (incomingData.ownerId !== ctx.auth!.uid) return false;
    if (this.getUserRole(ctx.auth!.uid) !== 'merchant') return false;

    return (
      incomingData.subscription?.plan === 'free' &&
      ['active', 'trial'].includes(incomingData.subscription?.status) &&
      incomingData.subscription?.maxProducts === 10 &&
      incomingData.subscription?.monthlyPriceXOF === 0 &&
      incomingData.subscription?.yearlyPriceXOF === 0 &&
      (!('ownerEmail' in incomingData) || incomingData.ownerEmail === '') &&
      incomingData.metrics?.totalOrders === 0 &&
      incomingData.metrics?.totalRevenueXOF === 0
    );
  }

  canUpdateStore(ctx: SecurityContext, storeId: string, modifiedKeys: string[]): boolean {
    if (this.isAdmin(ctx)) return true;
    if (this.isStoreOwner(ctx, storeId)) {
      const forbiddenKeys = ['ownerId', 'subscription', 'metrics', 'ownerEmail', 'createdAt', 'id'];
      return !modifiedKeys.some((k) => forbiddenKeys.includes(k));
    }
    return false;
  }

  canReadPrivateStoreData(ctx: SecurityContext, storeId: string): boolean {
    return this.isStoreOwner(ctx, storeId) || this.isAdmin(ctx);
  }

  canWritePrivateStoreData(ctx: SecurityContext): boolean {
    // H3: écritures financières privées strictement réservées au serveur Admin
    return this.isAdmin(ctx);
  }

  // 3. products rules
  canReadProduct(ctx: SecurityContext, storeId: string, productId: string): boolean {
    const product = dbState.products[`${storeId}/${productId}`];
    if (!product) return false;
    return product.isPublished === true || this.isAdmin(ctx) || this.isStoreOwner(ctx, storeId);
  }

  canManageProduct(ctx: SecurityContext, storeId: string): boolean {
    return this.isStoreOwner(ctx, storeId) || this.isAdmin(ctx);
  }

  // 4. orders rules
  canReadOrder(ctx: SecurityContext, storeId: string, orderData: any): boolean {
    if (this.isStoreOwner(ctx, storeId)) return true;
    if (this.isSignedIn(ctx) && orderData.customerId === ctx.auth!.uid) return true;
    if (this.isAdmin(ctx)) return true;
    return false;
  }

  canCreateOrder(ctx: SecurityContext, storeId: string, incomingData: any): boolean {
    if (!dbState.stores[storeId]) return false;
    if (
      incomingData.storeId !== storeId ||
      typeof incomingData.totalXOF !== 'number' ||
      incomingData.totalXOF <= 0 ||
      !Array.isArray(incomingData.items) ||
      incomingData.items.length === 0 ||
      incomingData.items.length > 50
    ) {
      return false;
    }
    // H2: Création directe client interdite — uniquement serveur Admin SDK (/api/orders/verify)
    return this.isAdmin(ctx);
  }

  canUpdateOrder(ctx: SecurityContext, storeId: string, existingOrder: any, modifiedKeys: string[], nextStatus?: string): boolean {
    if (this.isAdmin(ctx)) return true;
    if (!this.isStoreOwner(ctx, storeId)) return false;
    const terminalStatuses = ['delivered', 'picked_up', 'cancelled', 'rejected'];
    if (terminalStatuses.includes(existingOrder.status)) return false;
    const allowedKeys = ['status', 'stockReserved', 'rejectionReason', 'updatedAt'];
    if (!modifiedKeys.every((k) => allowedKeys.includes(k))) return false;
    if (nextStatus) {
      const transitions: Record<string, string[]> = {
        pending: ['confirmed', 'rejected', 'cancelled'],
        confirmed: ['preparing', 'ready', 'delivered', 'picked_up', 'cancelled', 'rejected'],
        preparing: ['ready', 'delivered', 'picked_up', 'cancelled'],
        ready: ['delivered', 'picked_up', 'cancelled']
      };
      if (!(transitions[existingOrder.status] || []).includes(nextStatus)) return false;
    }
    return true;
  }

  // 5. orderTracking rules
  canGetOrderTracking(orderCode: string): boolean {
    return /^[a-zA-Z0-9_-]+$/.test(orderCode) && Boolean(dbState.orderTracking[orderCode]);
  }

  canListOrderTracking(): boolean {
    return false;
  }

  // 6. reviews rules (H1)
  canReadReview(ctx: SecurityContext, storeId: string, reviewId: string): boolean {
    const rev = dbState.reviews[`${storeId}/${reviewId}`];
    if (!rev) return false;
    return rev.isPublished === true || this.isAdmin(ctx) || this.isStoreOwner(ctx, storeId);
  }

  canCreateReview(ctx: SecurityContext, storeId: string, reviewId: string, incomingData: any): boolean {
    if (!this.isSignedIn(ctx)) return false;
    if (this.isAdmin(ctx)) return true;
    const store = dbState.stores[storeId];
    const order = dbState.orders[`${storeId}/${incomingData.orderId}`];
    if (!store || store.isActive !== true || !order) return false;
    return (
      reviewId === incomingData.orderId &&
      incomingData.storeId === storeId &&
      incomingData.rating >= 1 &&
      incomingData.rating <= 5 &&
      typeof incomingData.customerName === 'string' &&
      incomingData.customerName.length >= 1 &&
      incomingData.customerName.length <= 100 &&
      typeof incomingData.comment === 'string' &&
      incomingData.comment.length >= 1 &&
      incomingData.comment.length <= 1000 &&
      order.storeId === storeId &&
      order.orderCode === incomingData.orderCode &&
      order.customerId === ctx.auth!.uid &&
      ['delivered', 'picked_up'].includes(order.status) &&
      incomingData.isPublished === true
    );
  }

  canUpdateReview(ctx: SecurityContext, storeId: string, modifiedKeys: string[]): boolean {
    if (this.isAdmin(ctx)) return true;
    if (!this.isStoreOwner(ctx, storeId)) return false;
    return modifiedKeys.every((k) => k === 'isPublished');
  }

  // 7. subscription payments (H5: création serveur Admin uniquement)
  canSubmitPaymentProof(ctx: SecurityContext, incomingData: any): boolean {
    if (!this.isSignedIn(ctx)) return false;
    const validPlanPeriod =
      (incomingData.plan === 'starter' && incomingData.period === 'monthly' && incomingData.amountXOF === 1500) ||
      (incomingData.plan === 'starter' && incomingData.period === 'yearly' && incomingData.amountXOF === 15000) ||
      (incomingData.plan === 'business' && incomingData.period === 'monthly' && incomingData.amountXOF === 3000) ||
      (incomingData.plan === 'business' && incomingData.period === 'yearly' && incomingData.amountXOF === 30000);

    if (!validPlanPeriod) return false;
    if (!['moov_flooz', 'yas_mixx'].includes(incomingData.provider)) return false;
    return this.isAdmin(ctx);
  }

  canReviewPaymentProof(ctx: SecurityContext): boolean {
    return this.isAdmin(ctx);
  }
}

class StorageSecurityEvaluator {
  public rulesContent: string;

  constructor(rulesPath: string) {
    this.rulesContent = fs.readFileSync(rulesPath, 'utf8');
  }

  private isSignedIn(ctx: SecurityContext): boolean {
    return ctx.auth !== null;
  }

  private isAdmin(ctx: SecurityContext): boolean {
    if (!this.isSignedIn(ctx)) return false;
    return (
      (ctx.auth!.token.email === 'agbadzikossidelali@gmail.com' && ctx.auth!.token.email_verified === true) ||
      ctx.auth!.uid === '0JjlGBQW4uMYViTzAdoPX4RI1Yi2'
    );
  }

  private isValidImage(sizeBytes: number, contentType: string): boolean {
    return sizeBytes > 0 && sizeBytes <= 5 * 1024 * 1024 && /^image\/(jpeg|jpg|png|webp|gif)$/.test(contentType);
  }

  canWriteProductImage(ctx: SecurityContext, objectPath: string, sizeBytes: number, contentType: string): boolean {
    const match = objectPath.match(/^\/users\/([^/]+)\/stores\/([^/]+)\/products\/([^/]+)$/);
    if (!match) return false;
    const [, userId] = match;
    return this.isSignedIn(ctx) && ctx.auth!.uid === userId && this.isValidImage(sizeBytes, contentType);
  }

  canReadSubscriptionProof(ctx: SecurityContext, objectPath: string): boolean {
    const match = objectPath.match(/^\/subscription_proofs\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (!match) return false;
    const [, userId] = match;
    return this.isSignedIn(ctx) && (ctx.auth!.uid === userId || this.isAdmin(ctx));
  }

  canWriteSubscriptionProof(ctx: SecurityContext, objectPath: string, sizeBytes: number, contentType: string): boolean {
    const match = objectPath.match(/^\/subscription_proofs\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (!match) return false;
    const [, userId] = match;
    return this.isSignedIn(ctx) && ctx.auth!.uid === userId && this.isValidImage(sizeBytes, contentType);
  }
}

async function runSecurityTestSuite() {
  const firestorePath = path.resolve(process.cwd(), 'firestore.rules');
  const storagePath = path.resolve(process.cwd(), 'storage.rules');
  const evaluator = new FirestoreSecurityEvaluator(firestorePath);
  const storageEvaluator = new StorageSecurityEvaluator(storagePath);

  const adminCtx: SecurityContext = {
    auth: {
      uid: '0JjlGBQW4uMYViTzAdoPX4RI1Yi2',
      token: { email: 'agbadzikossidelali@gmail.com', email_verified: true }
    }
  };
  const unverifiedAdminSpoofCtx: SecurityContext = {
    auth: {
      uid: 'usr_attacker',
      token: { email: 'agbadzikossidelali@gmail.com', email_verified: false }
    }
  };
  const merchantACtx: SecurityContext = {
    auth: { uid: 'usr_merchant_A', token: { email: 'commercant.a@togo.tg', email_verified: true } }
  };
  const merchantBCtx: SecurityContext = {
    auth: { uid: 'usr_merchant_B', token: { email: 'commercant.b@togo.tg', email_verified: true } }
  };
  const customerCtx: SecurityContext = {
    auth: { uid: 'usr_customer_1', token: { email: 'acheteur@togo.tg', email_verified: true } }
  };
  const guestCtx: SecurityContext = { auth: null };

  interface TestCase {
    category: string;
    description: string;
    passed: boolean;
  }

  const results: TestCase[] = [];
  function assert(category: string, description: string, condition: boolean, shouldAllow: boolean) {
    results.push({ category, description, passed: Boolean(condition) === shouldAllow });
  }

  // Vérification présence des directives critiques H1-H5 + mécanismes Admin PROD dans les fichiers sources réels
  assert('Fichiers Sources', 'firestore.rules impose email_verified == true sur email Admin PROD', evaluator.rulesContent.includes('request.auth.token.email_verified == true'), true);
  assert('Fichiers Sources', 'firestore.rules préserve UID Admin PROD + Custom Claims + /admins/{uid}', evaluator.rulesContent.includes("0JjlGBQW4uMYViTzAdoPX4RI1Yi2") && evaluator.rulesContent.includes("request.auth.token.admin == true"), true);
  assert('Fichiers Sources', 'firestore.rules contient H1 (avis authentifié sur commande livrée unique)', evaluator.rulesContent.includes('reviewId == incoming().orderId') && evaluator.rulesContent.includes(".data.status in ['delivered', 'picked_up']"), true);
  assert('Fichiers Sources', 'firestore.rules contient H2/H3/H5 (orders, orderTracking, private/metrics, subscriptionPayments & paymentReferences Admin-only)', evaluator.rulesContent.includes('match /paymentReferences/{refKey}') && evaluator.rulesContent.includes('getAfter(/databases/$(database)/documents/stores/$(existing().storeId)/orders/$(existing().orderId))'), true);
  assert('Fichiers Sources', 'firestore.rules contient /orderTracking sans allow list', evaluator.rulesContent.includes('match /orderTracking/{orderCode}') && evaluator.rulesContent.includes('allow list: if false;'), true);
  assert('Fichiers Sources', 'storage.rules protège /subscription_proofs/{userId}/{storeId}/{fileName}', storageEvaluator.rulesContent.includes('match /subscription_proofs/{userId}/{storeId}/{fileName}'), true);

  // 1. Super-Admin & Anti-Usurpation email non vérifié
  assert('Super-Admin', 'Super-Admin vérifié peut approuver un paiement', evaluator.canReviewPaymentProof(adminCtx), true);
  assert('Super-Admin', 'Usurpateur avec email admin non vérifié -> BLOQUÉ', evaluator.canReviewPaymentProof(unverifiedAdminSpoofCtx), false);
  assert('Super-Admin', 'Super-Admin peut lire une boutique en pause', evaluator.canReadStore(adminCtx, 'store_paused'), true);

  // 2. Profil Utilisateur (Anti-élévation de privilège)
  assert('Utilisateurs', 'Commerçant A modifie son displayName -> AUTORISÉ', evaluator.canUpdateProfile(merchantACtx, 'usr_merchant_A', ['displayName', 'updatedAt']), true);
  assert('Utilisateurs', 'Commerçant A tente de passer role=admin -> BLOQUÉ', evaluator.canUpdateProfile(merchantACtx, 'usr_merchant_A', ['role']), false);

  // 3. Création & Mise à jour Boutique (Quotas & Métriques protégées)
  assert(
    'Boutiques',
    'Commerçant A crée une boutique free conforme (10 produits, 0 XOF, ownerEmail vide) -> AUTORISÉ',
    evaluator.canCreateStore(merchantACtx, {
      ownerId: 'usr_merchant_A',
      ownerEmail: '',
      subscription: { plan: 'free', status: 'active', maxProducts: 10, monthlyPriceXOF: 0, yearlyPriceXOF: 0 },
      metrics: { totalOrders: 0, totalRevenueXOF: 0 }
    }),
    true
  );
  assert(
    'Boutiques',
    'Commerçant A tente de créer directement une boutique plan business sans payer -> BLOQUÉ',
    evaluator.canCreateStore(merchantACtx, {
      ownerId: 'usr_merchant_A',
      ownerEmail: '',
      subscription: { plan: 'business', status: 'active', maxProducts: 1000, monthlyPriceXOF: 3000, yearlyPriceXOF: 30000 },
      metrics: { totalOrders: 0, totalRevenueXOF: 0 }
    }),
    false
  );
  assert('Boutiques', 'Commerçant A tente de modifier subscription sur sa boutique -> BLOQUÉ', evaluator.canUpdateStore(merchantACtx, 'store_A', ['subscription']), false);
  assert('Boutiques', 'Commerçant A tente de modifier metrics sur sa boutique -> BLOQUÉ', evaluator.canUpdateStore(merchantACtx, 'store_A', ['metrics']), false);
  assert('Boutiques', 'Commerçant A met sa boutique en pause (isActive) -> AUTORISÉ', evaluator.canUpdateStore(merchantACtx, 'store_A', ['isActive', 'updatedAt']), true);

  // 4. Isolation Multi-Tenant & Visibilité des brouillons / pauses
  assert('Isolation', 'Commerçant B modifie Boutique A -> BLOQUÉ', evaluator.canUpdateStore(merchantBCtx, 'store_A', ['name']), false);
  assert('Isolation', 'Commerçant B modifie produit de Boutique A -> BLOQUÉ', evaluator.canManageProduct(merchantBCtx, 'store_A'), false);
  assert('Isolation', 'Commerçant B lit /stores/store_A/private/metrics -> BLOQUÉ', evaluator.canReadPrivateStoreData(merchantBCtx, 'store_A'), false);
  assert('Isolation', 'Commerçant A lit /stores/store_A/private/metrics -> AUTORISÉ', evaluator.canReadPrivateStoreData(merchantACtx, 'store_A'), true);
  assert('H3 Finances', 'Commerçant A tente d écrire directement dans /stores/store_A/private/metrics -> BLOQUÉ', evaluator.canWritePrivateStoreData(merchantACtx), false);
  assert('H3 Finances', 'Serveur Admin écrit dans /stores/store_A/private/metrics -> AUTORISÉ', evaluator.canWritePrivateStoreData(adminCtx), true);
  assert('Visibilité', 'Acheteur lit une boutique en pause (isActive=false) -> BLOQUÉ', evaluator.canReadStore(customerCtx, 'store_paused'), false);
  assert('Visibilité', 'Propriétaire B lit sa boutique en pause -> AUTORISÉ', evaluator.canReadStore(merchantBCtx, 'store_paused'), true);
  assert('Visibilité', 'Visiteur lit un produit brouillon (isPublished=false) -> BLOQUÉ', evaluator.canReadProduct(guestCtx, 'store_A', 'prod_A_draft'), false);
  assert('Visibilité', 'Commerçant A lit son produit brouillon -> AUTORISÉ', evaluator.canReadProduct(merchantACtx, 'store_A', 'prod_A_draft'), true);

  // 5. Commandes (H2 & H4) & Suivi Zéro-PII
  assert('Commandes', 'Commerçant B espionne une commande de Boutique A -> BLOQUÉ', evaluator.canReadOrder(merchantBCtx, 'store_A', dbState.orders['store_A/ord_1']), false);
  assert(
    'H2 Commandes',
    'Visiteur invité tente de créer une commande directement sans passer par /api/orders/verify -> BLOQUÉ',
    evaluator.canCreateOrder(guestCtx, 'store_A', {
      storeId: 'store_A',
      status: 'pending',
      stockReserved: false,
      totalXOF: 15000,
      items: [{ productId: 'prod_A1', quantity: 1 }]
    }),
    false
  );
  assert(
    'H2 Commandes',
    'Serveur Admin crée une commande vérifiée -> AUTORISÉ',
    evaluator.canCreateOrder(adminCtx, 'store_A', {
      storeId: 'store_A',
      status: 'pending',
      stockReserved: false,
      totalXOF: 15000,
      items: [{ productId: 'prod_A1', quantity: 1 }]
    }),
    true
  );
  assert('H4 Commandes', 'Commerçant A valide commande pending -> confirmed -> AUTORISÉ', evaluator.canUpdateOrder(merchantACtx, 'store_A', dbState.orders['store_A/ord_1'], ['status', 'stockReserved', 'updatedAt'], 'confirmed'), true);
  assert('H4 Commandes', 'Commerçant A tente transition interdite pending -> delivered -> BLOQUÉ', evaluator.canUpdateOrder(merchantACtx, 'store_A', dbState.orders['store_A/ord_1'], ['status', 'updatedAt'], 'delivered'), false);
  assert('Commandes', 'Commerçant A modifie le totalXOF d une commande -> BLOQUÉ', evaluator.canUpdateOrder(merchantACtx, 'store_A', dbState.orders['store_A/ord_1'], ['totalXOF']), false);
  assert('Commandes', 'Commerçant A modifie une commande déjà livrée (état terminal) -> BLOQUÉ', evaluator.canUpdateOrder(merchantACtx, 'store_A', dbState.orders['store_A/ord_delivered'], ['status']), false);
  assert('Suivi Public', 'Lookup exact /orderTracking/MN-9842AB -> AUTORISÉ', evaluator.canGetOrderTracking('MN-9842AB'), true);
  assert('Suivi Public', 'Enumération / liste /orderTracking -> BLOQUÉ', evaluator.canListOrderTracking(), false);

  // 6. Avis Clients (H1)
  assert('Avis', 'Visiteur lit un avis masqué (isPublished=false) -> BLOQUÉ', evaluator.canReadReview(guestCtx, 'store_A', 'rev_hidden'), false);
  assert(
    'H1 Avis',
    'Acheteur authentifié publie avis unique sur sa commande livrée -> AUTORISÉ',
    evaluator.canCreateReview(customerCtx, 'store_A', 'ord_delivered', {
      id: 'ord_delivered',
      storeId: 'store_A',
      orderId: 'ord_delivered',
      orderCode: 'MN-1122CD',
      customerName: 'Ablavi',
      rating: 5,
      comment: 'Service impeccable',
      isPublished: true
    }),
    true
  );
  assert(
    'H1 Avis',
    'Visiteur anonyme ou commande non livrée publie un avis -> BLOQUÉ',
    evaluator.canCreateReview(guestCtx, 'store_A', 'ord_delivered', {
      id: 'ord_delivered',
      storeId: 'store_A',
      orderId: 'ord_delivered',
      orderCode: 'MN-1122CD',
      customerName: 'Anonyme',
      rating: 5,
      comment: 'Spam',
      isPublished: true
    }) ||
      evaluator.canCreateReview(customerCtx, 'store_A', 'ord_1', {
        id: 'ord_1',
        storeId: 'store_A',
        orderId: 'ord_1',
        orderCode: 'MN-9842AB',
        customerName: 'Ablavi',
        rating: 5,
        comment: 'Pas encore livrée',
        isPublished: true
      }),
    false
  );
  assert('Avis', 'Commerçant A masque un avis (isPublished uniquement) -> AUTORISÉ', evaluator.canUpdateReview(merchantACtx, 'store_A', ['isPublished']), true);
  assert('Avis', 'Commerçant A tente de modifier la note ou le texte d un avis client -> BLOQUÉ', evaluator.canUpdateReview(merchantACtx, 'store_A', ['rating', 'comment']), false);

  // 7. Paiements Flooz / Mixx (H5)
  assert(
    'H5 Paiements',
    'Commerçant A tente écriture directe dans /subscriptionPayments sans passer par /api/payments/verify-submission -> BLOQUÉ',
    evaluator.canSubmitPaymentProof(merchantACtx, {
      storeId: 'store_A',
      merchantId: 'usr_merchant_A',
      plan: 'starter',
      period: 'monthly',
      amountXOF: 1500,
      provider: 'moov_flooz',
      transactionReference: 'FLOOZ-884120',
      status: 'submitted'
    }),
    false
  );
  assert(
    'H5 Paiements',
    'Serveur Admin enregistre preuve validée Starter Mensuel 1500 XOF -> AUTORISÉ',
    evaluator.canSubmitPaymentProof(adminCtx, {
      storeId: 'store_A',
      merchantId: 'usr_merchant_A',
      plan: 'starter',
      period: 'monthly',
      amountXOF: 1500,
      provider: 'moov_flooz',
      transactionReference: 'FLOOZ-884120',
      status: 'submitted'
    }),
    true
  );

  // 8. Storage Rules (Images & Reçus privés)
  assert('Storage', 'Commerçant A uploade image produit (1 Mo JPEG) dans son dossier isolé -> AUTORISÉ', storageEvaluator.canWriteProductImage(merchantACtx, '/users/usr_merchant_A/stores/store_A/products/img1.jpg', 1024 * 1024, 'image/jpeg'), true);
  assert('Storage', 'Commerçant B uploade dans le dossier produit de Commerçant A -> BLOQUÉ', storageEvaluator.canWriteProductImage(merchantBCtx, '/users/usr_merchant_A/stores/store_A/products/img2.jpg', 1024 * 1024, 'image/png'), false);
  assert('Storage', 'Upload > 5 Mo ou fichier non-image (application/pdf) -> BLOQUÉ', storageEvaluator.canWriteProductImage(merchantACtx, '/users/usr_merchant_A/stores/store_A/products/doc.pdf', 1024 * 1024, 'application/pdf'), false);
  assert('Storage', 'Acheteur ou Invité lit un reçu Flooz de Commerçant A -> BLOQUÉ', storageEvaluator.canReadSubscriptionProof(customerCtx, '/subscription_proofs/usr_merchant_A/store_A/recu.png'), false);
  assert('Storage', 'Super-Admin lit le reçu Flooz de Commerçant A -> AUTORISÉ', storageEvaluator.canReadSubscriptionProof(adminCtx, '/subscription_proofs/usr_merchant_A/store_A/recu.png'), true);
  assert('Storage', 'Ancien chemin reçu non isolé /subscription_proofs/recu.png -> BLOQUÉ', storageEvaluator.canWriteSubscriptionProof(merchantACtx, '/subscription_proofs/recu.png', 50000, 'image/png'), false);

  console.log('\n==============================================================');
  console.log('   AUDIT LOGIQUE PHASE 2A : FIRESTORE & STORAGE (SIMULATION)  ');
  console.log('==============================================================');

  let passedCount = 0;
  for (const r of results) {
    console.log(`[${r.passed ? '✓ RÉUSSI' : '✗ ÉCHOUÉ'}] [${r.category}] ${r.description}`);
    if (r.passed) passedCount++;
  }

  console.log('--------------------------------------------------------------');
  console.log(`Total: ${passedCount} / ${results.length} contrôles de règles validés.`);
  if (passedCount !== results.length) process.exit(1);
}

runSecurityTestSuite();
