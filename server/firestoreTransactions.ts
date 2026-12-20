import crypto from 'node:crypto';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { getPlanAmountXOF, isPaidPlan } from '../src/config/pricingPlans.ts';
import {
  isValidOrderStatusTransition,
  validateAndComputeOrder,
  type RawOrderPreparationInput
} from '../src/lib/orderValidation.ts';
import {
  normalizeTransactionReference,
  validatePaymentSubmissionPayload
} from '../src/lib/paymentSecurity.ts';
import {
  buildActivatedPaidSubscription,
  resolveSubscriptionAfterPaymentRejection
} from '../src/lib/subscriptionUtils.ts';
import type {
  Order,
  OrderStatus,
  OrderTrackingInfo,
  Product,
  Store,
  StorePrivateMetrics,
  SubscriptionPayment
} from '../src/types/index.ts';

export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const TERMINAL_ORDER_STATUSES: OrderStatus[] = ['delivered', 'picked_up', 'cancelled', 'rejected'];

export class HttpAppError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, message: string, code: string = 'APP_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ServerAuthActor {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
}

function stripUndefined<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefined(val);
      }
    }
    return out as T;
  }
  return input;
}

export function hashPaymentReferenceKey(normalizedRef: string): string {
  return crypto.createHash('sha256').update(normalizedRef).digest('hex');
}

export function isValidProofUrlFormat(url?: string): boolean {
  if (!url) return true;
  if (url.length > 1000) return false;
  return /^(https:\/\/|\/api\/media\/receipt\?)/.test(url);
}

function generateCandidateOrderCode(): string {
  const orderCodeNum = 1000 + crypto.randomInt(0, 9000);
  const orderCodeSuffix = crypto.randomBytes(2).toString('hex').toUpperCase().slice(0, 2);
  return `MN-${orderCodeNum}${orderCodeSuffix}`;
}

function buildOrderTrackingRecord(order: Order, storeName: string): OrderTrackingInfo {
  return stripUndefined({
    orderCode: order.orderCode,
    orderId: order.id,
    storeId: order.storeId,
    storeName: (storeName || 'Boutique MINISTORE').slice(0, 100),
    status: order.status,
    deliveryMode: order.deliveryMode,
    totalXOF: order.totalXOF,
    rejectionReason: order.rejectionReason,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt
  });
}

/**
 * H2: Validation serveur autoritative + création atomique (commande + suivi zéro-PII)
 * dans une transaction Firestore Admin SDK avec idempotence persistante.
 */
export async function verifyAndCreateOrderWithTransaction(params: {
  db: Firestore;
  authUser: ServerAuthActor | null;
  body: Partial<RawOrderPreparationInput>;
  nowMs?: number;
}): Promise<{
  order: Order;
  storeName: string;
  deduplicated: boolean;
  persisted: boolean;
  verifiedAt: string;
}> {
  const { db, authUser, body } = params;
  const now = params.nowMs ?? Date.now();

  const storeId = typeof body.storeId === 'string' ? body.storeId.trim() : '';
  if (!storeId || !SAFE_ID_REGEX.test(storeId)) {
    throw new HttpAppError(400, 'Identifiant de boutique invalide.', 'INVALID_STORE_ID');
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const uniqueProductIds = Array.from(
    new Set(
      rawItems
        .map((i) => (typeof i?.productId === 'string' ? i.productId.trim() : ''))
        .filter((id) => SAFE_ID_REGEX.test(id))
    )
  );
  if (uniqueProductIds.length === 0) {
    throw new HttpAppError(400, 'Aucun article valide dans la commande.', 'EMPTY_ITEMS');
  }

  const clientRequestId =
    typeof body.clientRequestId === 'string' && SAFE_ID_REGEX.test(body.clientRequestId.trim())
      ? body.clientRequestId.trim()
      : '';
  const scopedIdempotencyKey = clientRequestId
    ? `${storeId}:${authUser?.uid || 'guest'}:${clientRequestId}`
    : '';
  const deterministicOrderId = scopedIdempotencyKey
    ? `ord_${crypto.createHash('sha256').update(scopedIdempotencyKey).digest('hex').slice(0, 20)}`
    : `ord_${now}_${crypto.randomBytes(4).toString('hex')}`;

  return await db.runTransaction(async (tx: Transaction) => {
    const storeRef = db.collection('stores').doc(storeId);
    const orderRef = storeRef.collection('orders').doc(deterministicOrderId);

    // Phase 1: ALL READS FIRST
    const [storeSnap, existingOrderSnap, ...productSnaps] = await Promise.all([
      tx.get(storeRef),
      tx.get(orderRef),
      ...uniqueProductIds.map((pid) => tx.get(storeRef.collection('products').doc(pid)))
    ]);

    if (!storeSnap.exists) {
      throw new HttpAppError(404, 'Boutique introuvable dans Firestore.', 'STORE_NOT_FOUND');
    }
    const store = storeSnap.data() as Store;

    if (clientRequestId && existingOrderSnap.exists) {
      const existingOrder = existingOrderSnap.data() as Order;
      if (existingOrder.storeId === storeId) {
        return {
          order: existingOrder,
          storeName: store.name || 'Boutique MINISTORE',
          deduplicated: true,
          persisted: true,
          verifiedAt: existingOrder.createdAt
        };
      }
    }

    const productsById = new Map<string, Product>();
    for (const pSnap of productSnaps) {
      if (pSnap.exists) {
        const prod = pSnap.data() as Product;
        if (prod && prod.id) {
          productsById.set(prod.id, prod);
        }
      }
    }

    const allowInactive = Boolean(authUser && (authUser.isSuperAdmin || store.ownerId === authUser.uid));
    let verified;
    try {
      verified = validateAndComputeOrder({
        store,
        productsById,
        input: body as RawOrderPreparationInput,
        allowInactiveStore: allowInactive
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de validation de la commande.';
      throw new HttpAppError(400, msg, 'ORDER_VALIDATION_FAILED');
    }

    // Réserver un code commande unique sans écraser un suivi existant
    let chosenOrderCode = '';
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateCandidateOrderCode();
      const trackingSnap = await tx.get(db.collection('orderTracking').doc(candidate));
      if (!trackingSnap.exists) {
        chosenOrderCode = candidate;
        break;
      }
    }
    if (!chosenOrderCode) {
      throw new HttpAppError(503, 'Impossible de générer un code commande unique.', 'ORDER_CODE_COLLISION');
    }

    const nowIso = new Date(now).toISOString();
    const order: Order = stripUndefined({
      id: deterministicOrderId,
      orderCode: chosenOrderCode,
      storeId: verified.storeId,
      ...(authUser?.uid ? { customerId: authUser.uid } : {}),
      customerInfo: verified.customerInfo,
      items: verified.items,
      deliveryMode: verified.deliveryMode,
      deliveryFeeXOF: verified.deliveryFeeXOF,
      subtotalXOF: verified.subtotalXOF,
      ...(verified.discountXOF > 0 ? { discountXOF: verified.discountXOF } : {}),
      ...(verified.promoCode ? { promoCode: verified.promoCode } : {}),
      totalXOF: verified.totalXOF,
      status: 'pending',
      stockReserved: false,
      source: verified.source,
      createdAt: nowIso,
      updatedAt: nowIso
    });

    const trackingPayload = buildOrderTrackingRecord(order, verified.storeName);

    // Phase 2: ALL WRITES
    tx.set(orderRef, order);
    tx.set(db.collection('orderTracking').doc(order.orderCode), trackingPayload);

    return {
      order,
      storeName: verified.storeName,
      deduplicated: false,
      persisted: true,
      verifiedAt: nowIso
    };
  });
}

/**
 * H3 & H4: Transition transactionnelle serveur d'une commande
 * - Vérifie propriété commerçant / Super-Admin
 * - Applique strictement la machine à états et verrouille les états terminaux
 * - Empêche toute double réservation de stock ou stock négatif
 * - Met à jour atomiquement produits, commande, orderTracking et private/metrics
 */
export async function transitionOrderStatusWithTransaction(params: {
  db: Firestore;
  authUser: ServerAuthActor;
  storeId: string;
  orderId: string;
  newStatus: OrderStatus;
  rejectionReason?: string;
  nowMs?: number;
}): Promise<{ order: Order; storeName: string }> {
  const { db, authUser, storeId, orderId, newStatus, rejectionReason } = params;
  const now = params.nowMs ?? Date.now();

  if (!storeId || !SAFE_ID_REGEX.test(storeId) || !orderId || !SAFE_ID_REGEX.test(orderId)) {
    throw new HttpAppError(400, 'Identifiants de boutique ou de commande invalides.', 'INVALID_ID');
  }

  return await db.runTransaction(async (tx: Transaction) => {
    const storeRef = db.collection('stores').doc(storeId);
    const orderRef = storeRef.collection('orders').doc(orderId);
    const privateMetricsRef = storeRef.collection('private').doc('metrics');

    // Phase 1: ALL READS
    const [storeSnap, orderSnap, privateMetricsSnap] = await Promise.all([
      tx.get(storeRef),
      tx.get(orderRef),
      tx.get(privateMetricsRef)
    ]);

    if (!storeSnap.exists) {
      throw new HttpAppError(404, 'Boutique introuvable dans Firestore.', 'STORE_NOT_FOUND');
    }
    const storeData = storeSnap.data() as Store;
    if (!authUser.isSuperAdmin && storeData.ownerId !== authUser.uid) {
      throw new HttpAppError(403, 'Action interdite : cette boutique ne vous appartient pas.', 'FORBIDDEN');
    }

    if (!orderSnap.exists) {
      throw new HttpAppError(404, 'Commande introuvable dans Firestore.', 'ORDER_NOT_FOUND');
    }
    const orderData = orderSnap.data() as Order;
    if (orderData.storeId !== storeId) {
      throw new HttpAppError(403, 'Incohérence de boutique sur la commande.', 'STORE_MISMATCH');
    }

    const prevStatus = orderData.status;
    if (TERMINAL_ORDER_STATUSES.includes(prevStatus)) {
      throw new HttpAppError(
        409,
        `Cette commande est déjà dans un état final (${prevStatus}) et ne peut plus être modifiée.`,
        'ORDER_TERMINAL_LOCKED'
      );
    }

    if (!isValidOrderStatusTransition(prevStatus, newStatus)) {
      throw new HttpAppError(
        400,
        `Transition de statut interdite (${prevStatus} -> ${newStatus}).`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const uniqueProductIds = Array.from(new Set(orderData.items.map((item) => item.productId)));
    const trackingRef = db.collection('orderTracking').doc(orderData.orderCode);

    const [trackingSnap, ...productSnaps] = await Promise.all([
      tx.get(trackingRef),
      ...uniqueProductIds.map((pid) => tx.get(storeRef.collection('products').doc(pid)))
    ]);

    const productsMap = new Map<string, Product>();
    for (const pSnap of productSnaps) {
      if (pSnap.exists) {
        productsMap.set(pSnap.id, pSnap.data() as Product);
      }
    }

    const wasReserved = Boolean(orderData.stockReserved);

    // Contrôle strict de disponibilité avant réservation (évite double réservation et stock négatif)
    if (newStatus === 'confirmed' && !wasReserved) {
      const neededByKey = new Map<string, { item: Order['items'][number]; qty: number }>();
      for (const item of orderData.items) {
        const key = `${item.productId}::${item.variantId || ''}`;
        const prev = neededByKey.get(key);
        neededByKey.set(key, {
          item,
          qty: (prev?.qty || 0) + item.quantity
        });
      }

      for (const { item, qty } of neededByKey.values()) {
        const prod = productsMap.get(item.productId);
        if (!prod) continue;

        if (item.variantId && prod.variants) {
          const variant = prod.variants.find((v) => v.id === item.variantId);
          if (!variant || variant.stockQuantity < qty) {
            throw new HttpAppError(
              409,
              `Stock insuffisant pour ${item.title}. Disponible: ${variant?.stockQuantity || 0}`,
              'INSUFFICIENT_STOCK'
            );
          }
        } else if (prod.stockQuantity < qty) {
          throw new HttpAppError(
            409,
            `Stock insuffisant pour ${item.title}. Disponible: ${prod.stockQuantity}`,
            'INSUFFICIENT_STOCK'
          );
        }
      }
    }

    // Phase 2: ALL WRITES
    const nowIso = new Date(now).toISOString();
    let nextStockReserved = wasReserved;
    const workingProducts = new Map<string, Product>();
    for (const [pid, prod] of productsMap.entries()) {
      workingProducts.set(pid, {
        ...prod,
        variants: prod.variants ? prod.variants.map((v) => ({ ...v })) : undefined
      });
    }
    const dirtyProductIds = new Set<string>();

    if (newStatus === 'confirmed' && !wasReserved) {
      for (const item of orderData.items) {
        const prod = workingProducts.get(item.productId);
        if (!prod) continue;
        if (item.variantId && prod.variants) {
          prod.variants = prod.variants.map((v) =>
            v.id === item.variantId
              ? {
                  ...v,
                  stockQuantity: v.stockQuantity - item.quantity,
                  reservedQuantity: (v.reservedQuantity || 0) + item.quantity
                }
              : v
          );
        } else {
          prod.stockQuantity -= item.quantity;
          prod.reservedQuantity = (prod.reservedQuantity || 0) + item.quantity;
        }
        dirtyProductIds.add(item.productId);
      }
      nextStockReserved = true;
    }

    if ((newStatus === 'cancelled' || newStatus === 'rejected') && wasReserved) {
      for (const item of orderData.items) {
        const prod = workingProducts.get(item.productId);
        if (!prod) continue;
        if (item.variantId && prod.variants) {
          prod.variants = prod.variants.map((v) =>
            v.id === item.variantId
              ? {
                  ...v,
                  stockQuantity: v.stockQuantity + item.quantity,
                  reservedQuantity: Math.max(0, (v.reservedQuantity || 0) - item.quantity)
                }
              : v
          );
        } else {
          prod.stockQuantity += item.quantity;
          prod.reservedQuantity = Math.max(0, (prod.reservedQuantity || 0) - item.quantity);
        }
        dirtyProductIds.add(item.productId);
      }
      nextStockReserved = false;
    }

    if (newStatus === 'delivered' || newStatus === 'picked_up') {
      if (wasReserved) {
        for (const item of orderData.items) {
          const prod = workingProducts.get(item.productId);
          if (!prod) continue;
          if (item.variantId && prod.variants) {
            prod.variants = prod.variants.map((v) =>
              v.id === item.variantId
                ? {
                    ...v,
                    reservedQuantity: Math.max(0, (v.reservedQuantity || 0) - item.quantity)
                  }
                : v
            );
          } else {
            prod.reservedQuantity = Math.max(0, (prod.reservedQuantity || 0) - item.quantity);
          }
          dirtyProductIds.add(item.productId);
        }
        nextStockReserved = false;
      }

      const existingPrivate = privateMetricsSnap.exists
        ? (privateMetricsSnap.data() as StorePrivateMetrics)
        : undefined;
      const baseOrders = existingPrivate?.totalOrders ?? 0;
      const baseRevenue = existingPrivate?.totalRevenueXOF ?? 0;
      const ownerEmail = existingPrivate?.ownerEmail ?? '';

      tx.set(
        privateMetricsRef,
        stripUndefined({
          storeId,
          ownerEmail,
          totalOrders: baseOrders + 1,
          totalRevenueXOF: baseRevenue + orderData.totalXOF,
          updatedAt: nowIso
        })
      );
    }

    for (const pid of dirtyProductIds) {
      const prod = workingProducts.get(pid);
      if (!prod) continue;
      const pRef = storeRef.collection('products').doc(pid);
      if (prod.variants) {
        tx.update(pRef, {
          variants: prod.variants,
          stockQuantity: prod.stockQuantity,
          reservedQuantity: prod.reservedQuantity,
          updatedAt: nowIso
        });
      } else {
        tx.update(pRef, {
          stockQuantity: prod.stockQuantity,
          reservedQuantity: prod.reservedQuantity,
          updatedAt: nowIso
        });
      }
    }

    const cleanRejectionReason =
      typeof rejectionReason === 'string' && rejectionReason.trim()
        ? rejectionReason.trim().slice(0, 300)
        : orderData.rejectionReason;

    const updatedOrder: Order = stripUndefined({
      ...orderData,
      status: newStatus,
      stockReserved: nextStockReserved,
      rejectionReason: cleanRejectionReason,
      updatedAt: nowIso
    });

    tx.update(
      orderRef,
      stripUndefined({
        status: newStatus,
        stockReserved: nextStockReserved,
        ...(cleanRejectionReason ? { rejectionReason: cleanRejectionReason } : {}),
        updatedAt: nowIso
      })
    );

    const storeName = storeData.name || 'Boutique MINISTORE';
    if (trackingSnap.exists) {
      tx.update(
        trackingRef,
        stripUndefined({
          status: newStatus,
          ...(cleanRejectionReason ? { rejectionReason: cleanRejectionReason } : {}),
          updatedAt: nowIso
        })
      );
    } else {
      tx.set(trackingRef, buildOrderTrackingRecord(updatedOrder, storeName));
    }

    return { order: updatedOrder, storeName };
  });
}

/**
 * H3: Initialisation serveur stricte de /stores/{storeId}/private/metrics (0 commande, 0 FCFA).
 */
export async function initStorePrivateMetricsWithTransaction(params: {
  db: Firestore;
  authUser: ServerAuthActor;
  storeId: string;
  nowMs?: number;
}): Promise<StorePrivateMetrics> {
  const { db, authUser, storeId } = params;
  const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();

  if (!storeId || !SAFE_ID_REGEX.test(storeId)) {
    throw new HttpAppError(400, 'Identifiant de boutique invalide.', 'INVALID_STORE_ID');
  }

  return await db.runTransaction(async (tx: Transaction) => {
    const storeRef = db.collection('stores').doc(storeId);
    const privateRef = storeRef.collection('private').doc('metrics');

    const [storeSnap, privateSnap] = await Promise.all([tx.get(storeRef), tx.get(privateRef)]);
    if (!storeSnap.exists) {
      throw new HttpAppError(404, 'Boutique introuvable dans Firestore.', 'STORE_NOT_FOUND');
    }
    const storeData = storeSnap.data() as Store;
    if (!authUser.isSuperAdmin && storeData.ownerId !== authUser.uid) {
      throw new HttpAppError(403, 'Accès refusé : cette boutique ne vous appartient pas.', 'FORBIDDEN');
    }

    if (privateSnap.exists) {
      const existing = privateSnap.data() as StorePrivateMetrics;
      if (!existing.ownerEmail && authUser.email) {
        const updated: StorePrivateMetrics = {
          ...existing,
          ownerEmail: authUser.email.slice(0, 150),
          updatedAt: nowIso
        };
        tx.update(privateRef, {
          ownerEmail: updated.ownerEmail,
          updatedAt: nowIso
        });
        return updated;
      }
      return existing;
    }

    const initial: StorePrivateMetrics = {
      storeId,
      ownerEmail: (authUser.email || '').slice(0, 150),
      totalOrders: 0,
      totalRevenueXOF: 0,
      updatedAt: nowIso
    };
    tx.set(privateRef, initial);
    return initial;
  });
}

/**
 * H5: Soumission atomique et persistante d'une preuve Mobile Money
 * avec verrou anti-rejeu /paymentReferences/{refKey}.
 */
export async function submitSubscriptionPaymentWithTransaction(params: {
  db: Firestore;
  authUser: ServerAuthActor;
  body: {
    storeId?: string;
    plan?: string;
    period?: string;
    amountXOF?: number;
    provider?: string;
    senderPhoneNumber?: string;
    transactionReference?: string;
    screenshotProofUrl?: string;
    recipientName?: string;
  };
  nowMs?: number;
}): Promise<{
  valid: true;
  persisted: true;
  payment: SubscriptionPayment;
  validated: ReturnType<typeof validatePaymentSubmissionPayload>;
  serverNowIso: string;
}> {
  const { db, authUser, body } = params;
  const now = params.nowMs ?? Date.now();
  const nowIso = new Date(now).toISOString();

  const storeId = typeof body.storeId === 'string' ? body.storeId.trim() : '';
  if (!storeId || !SAFE_ID_REGEX.test(storeId)) {
    throw new HttpAppError(400, 'Identifiant de boutique invalide.', 'INVALID_STORE_ID');
  }

  const proofUrl = typeof body.screenshotProofUrl === 'string' ? body.screenshotProofUrl.trim() : '';
  if (!isValidProofUrlFormat(proofUrl)) {
    throw new HttpAppError(
      400,
      'URL de justificatif invalide (lien HTTPS ou justificatif privé sécurisé attendu).',
      'INVALID_PROOF_URL'
    );
  }

  let validated: ReturnType<typeof validatePaymentSubmissionPayload>;
  try {
    validated = validatePaymentSubmissionPayload({ ...body, screenshotProofUrl: proofUrl }, []);
  } catch (err) {
    throw new HttpAppError(
      400,
      err instanceof Error ? err.message : 'Preuve de paiement invalide.',
      'INVALID_PAYMENT_PAYLOAD'
    );
  }

  const refKey = hashPaymentReferenceKey(validated.normalizedReference);
  const paymentId = `pay_${now}_${crypto.randomBytes(4).toString('hex')}`;

  return await db.runTransaction(async (tx: Transaction) => {
    const storeRef = db.collection('stores').doc(storeId);
    const refLockRef = db.collection('paymentReferences').doc(refKey);
    const paymentRef = db.collection('subscriptionPayments').doc(paymentId);
    const dupApprovedQuery = db
      .collection('subscriptionPayments')
      .where('transactionReference', '==', validated.normalizedReference)
      .limit(5);

    const [storeSnap, refLockSnap, dupSnap] = await Promise.all([
      tx.get(storeRef),
      tx.get(refLockRef),
      tx.get(dupApprovedQuery)
    ]);

    if (!storeSnap.exists) {
      throw new HttpAppError(404, 'Boutique introuvable dans Firestore.', 'STORE_NOT_FOUND');
    }
    const storeData = storeSnap.data() as Store;
    if (!authUser.isSuperAdmin && storeData.ownerId !== authUser.uid) {
      throw new HttpAppError(403, 'Accès refusé : cette boutique ne vous appartient pas.', 'FORBIDDEN');
    }

    if (refLockSnap.exists) {
      const lockData = refLockSnap.data() as { status?: string };
      if (lockData.status === 'submitted' || lockData.status === 'approved') {
        throw new HttpAppError(
          409,
          `Référence de transaction ${validated.normalizedReference} refusée : cette référence SMS a déjà été soumise ou validée.`,
          'DUPLICATE_TRANSACTION_REF'
        );
      }
    }

    const legacyDup = dupSnap.docs.find((d) => {
      const p = d.data() as Partial<SubscriptionPayment>;
      return p.status === 'submitted' || p.status === 'approved';
    });
    if (legacyDup) {
      throw new HttpAppError(
        409,
        `Référence de transaction ${validated.normalizedReference} refusée : cette référence SMS a déjà été soumise ou validée.`,
        'DUPLICATE_TRANSACTION_REF'
      );
    }

    const payment: SubscriptionPayment = stripUndefined({
      id: paymentId,
      storeId,
      storeName: (storeData.name || 'Boutique MINISTORE').slice(0, 100),
      merchantId: storeData.ownerId || authUser.uid,
      merchantEmail: (authUser.email || '').slice(0, 150),
      plan: validated.plan,
      period: validated.period,
      amountXOF: validated.amountXOF,
      provider: validated.provider,
      senderPhoneNumber: validated.senderPhoneNumber,
      transactionReference: validated.normalizedReference,
      screenshotProofUrl: proofUrl,
      status: 'submitted',
      createdAt: nowIso
    });

    tx.set(paymentRef, payment);
    tx.set(refLockRef, {
      refKey,
      normalizedReference: validated.normalizedReference,
      paymentId,
      storeId,
      merchantId: payment.merchantId,
      status: 'submitted',
      createdAt: nowIso,
      updatedAt: nowIso
    });
    tx.update(storeRef, {
      'subscription.status': 'pending_verification',
      updatedAt: nowIso
    });

    return {
      valid: true,
      persisted: true,
      payment,
      validated,
      serverNowIso: nowIso
    };
  });
}

/**
 * H5: Approbation / rejet atomique et persistant côté Super-Admin
 * avec mise à jour synchronisée de subscriptionPayments, paymentReferences et stores.subscription.
 */
export async function processAdminPaymentActionWithTransaction(params: {
  db: Firestore;
  authUser: ServerAuthActor;
  paymentId: string;
  action: 'approve' | 'reject';
  rejectionReason?: string;
  nowMs?: number;
}): Promise<{
  verified: true;
  persisted: true;
  action: 'approve' | 'reject';
  normalizedReference: string;
  rejectionReason?: string;
  nextSubscription?: Store['subscription'];
  adminUid: string;
  serverNowIso: string;
}> {
  const { db, authUser, paymentId, action, rejectionReason } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!authUser.isSuperAdmin) {
    throw new HttpAppError(
      403,
      'Action interdite : seul le Super-Admin habilité peut valider ou rejeter un paiement.',
      'FORBIDDEN'
    );
  }
  if (!paymentId || !SAFE_ID_REGEX.test(paymentId)) {
    throw new HttpAppError(400, 'Identifiant de paiement invalide.', 'INVALID_PAYMENT_ID');
  }
  if (action !== 'approve' && action !== 'reject') {
    throw new HttpAppError(400, 'Action administrative invalide.', 'INVALID_ACTION');
  }

  return await db.runTransaction(async (tx: Transaction) => {
    const paymentRef = db.collection('subscriptionPayments').doc(paymentId);
    const paymentSnap = await tx.get(paymentRef);

    if (!paymentSnap.exists) {
      throw new HttpAppError(404, 'Paiement introuvable dans Firestore.', 'PAYMENT_NOT_FOUND');
    }

    const payment = paymentSnap.data() as SubscriptionPayment;
    if (payment.status !== 'submitted') {
      throw new HttpAppError(
        409,
        `Ce paiement a déjà été traité (statut actuel : ${payment.status}).`,
        'PAYMENT_ALREADY_PROCESSED'
      );
    }

    const normRef = normalizeTransactionReference(payment.transactionReference);
    const refKey = hashPaymentReferenceKey(normRef);
    const storeRef = db.collection('stores').doc(payment.storeId);
    const refLockRef = db.collection('paymentReferences').doc(refKey);

    const [storeSnap, refLockSnap] = await Promise.all([tx.get(storeRef), tx.get(refLockRef)]);

    if (!storeSnap.exists) {
      throw new HttpAppError(404, 'Boutique associée introuvable dans Firestore.', 'STORE_NOT_FOUND');
    }
    const store = storeSnap.data() as Store;

    if (action === 'approve') {
      if (!isPaidPlan(payment.plan) || (payment.period !== 'monthly' && payment.period !== 'yearly')) {
        throw new HttpAppError(400, 'Plan ou période invalide sur la demande de paiement.', 'INVALID_PLAN');
      }
      const expectedAmount = getPlanAmountXOF(payment.plan, payment.period);
      if (Number(payment.amountXOF) !== expectedAmount) {
        throw new HttpAppError(
          400,
          `Incohérence de montant (${payment.amountXOF} FCFA != ${expectedAmount} FCFA attendus).`,
          'AMOUNT_MISMATCH'
        );
      }

      if (refLockSnap.exists) {
        const lockData = refLockSnap.data() as { status?: string; paymentId?: string };
        if (lockData.status === 'approved' && lockData.paymentId && lockData.paymentId !== paymentId) {
          throw new HttpAppError(
            409,
            `Approbation bloquée : la référence SMS ${normRef} a déjà été approuvée sur un autre paiement.`,
            'DUPLICATE_APPROVED_REF'
          );
        }
      }

      const dupApprovedSnap = await tx.get(
        db
          .collection('subscriptionPayments')
          .where('transactionReference', '==', normRef)
          .where('status', '==', 'approved')
          .limit(5)
      );
      const conflictDoc = dupApprovedSnap.docs.find((d) => d.id !== paymentId);
      if (conflictDoc) {
        throw new HttpAppError(
          409,
          `Approbation bloquée : la référence SMS ${normRef} a déjà été approuvée sur un autre paiement.`,
          'DUPLICATE_APPROVED_REF'
        );
      }

      const nextSubscription = buildActivatedPaidSubscription(
        payment.plan,
        payment.period,
        store.subscription,
        nowMs
      );

      tx.update(paymentRef, {
        status: 'approved',
        reviewedByAdminId: authUser.uid,
        reviewedAt: nowIso
      });
      tx.set(
        refLockRef,
        {
          refKey,
          normalizedReference: normRef,
          paymentId,
          storeId: payment.storeId,
          merchantId: payment.merchantId,
          status: 'approved',
          createdAt: refLockSnap.exists
            ? (refLockSnap.data() as { createdAt?: string }).createdAt || payment.createdAt || nowIso
            : payment.createdAt || nowIso,
          updatedAt: nowIso
        },
        { merge: true }
      );
      tx.update(storeRef, {
        subscription: stripUndefined(nextSubscription),
        updatedAt: nowIso
      });

      return {
        verified: true,
        persisted: true,
        action: 'approve',
        normalizedReference: normRef,
        nextSubscription,
        adminUid: authUser.uid,
        serverNowIso: nowIso
      };
    }

    // Rejection path
    const cleanReason =
      (rejectionReason || '').trim().slice(0, 300) || 'Référence de transfert non confirmée.';
    const nextSubscription = resolveSubscriptionAfterPaymentRejection(store.subscription, nowMs);

    tx.update(paymentRef, {
      status: 'rejected',
      rejectionReason: cleanReason,
      reviewedByAdminId: authUser.uid,
      reviewedAt: nowIso
    });
    tx.set(
      refLockRef,
      {
        refKey,
        normalizedReference: normRef,
        paymentId,
        storeId: payment.storeId,
        merchantId: payment.merchantId,
        status: 'rejected',
        createdAt: refLockSnap.exists
          ? (refLockSnap.data() as { createdAt?: string }).createdAt || payment.createdAt || nowIso
          : payment.createdAt || nowIso,
        updatedAt: nowIso
      },
      { merge: true }
    );
    if (store.subscription?.status === 'pending_verification') {
      tx.update(storeRef, {
        subscription: stripUndefined(nextSubscription),
        updatedAt: nowIso
      });
    }

    return {
      verified: true,
      persisted: true,
      action: 'reject',
      normalizedReference: normRef,
      rejectionReason: cleanReason,
      nextSubscription,
      adminUid: authUser.uid,
      serverNowIso: nowIso
    };
  });
}
