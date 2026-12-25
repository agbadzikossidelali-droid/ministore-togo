import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  setDoc,
  startAfter,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildStoreSettingsUpdatePayload } from './storePayload';
import {
  Order,
  OrderStatus,
  OrderTrackingInfo,
  Product,
  Review,
  Store,
  StorePrivateMetrics,
  StoreSubscription,
  SubscriptionPayment,
  UserProfile
} from '../types';

/**
 * Remove `undefined` values recursively so Firestore writes never fail with
 * "Unsupported field value: undefined".
 */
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

function buildPublicStorePayload(store: Store): Store {
  return stripUndefined({
    ...store,
    ownerEmail: '',
    metrics: {
      totalOrders: 0,
      totalRevenueXOF: 0,
      viewsCount: store.metrics?.viewsCount ?? 0,
      ratingAvg: store.metrics?.ratingAvg ?? 5,
      reviewCount: store.metrics?.reviewCount ?? 0
    }
  });
}

function buildTrackingPayload(order: Order, storeName: string): OrderTrackingInfo {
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
 * USERS SERVICE
 */
export async function syncUserProfileToFirestore(
  user: UserProfile,
  options?: { isUpdate?: boolean; isAdmin?: boolean }
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const userDocRef = doc(db, 'users', user.uid);
    if (options?.isUpdate && !options?.isAdmin) {
      await updateDoc(
        userDocRef,
        stripUndefined({
          displayName: (user.displayName || '').slice(0, 100),
          phoneNumber: (user.phoneNumber || '').slice(0, 30),
          photoURL: (user.photoURL || '').slice(0, 1000),
          ownedStoreIds: (user.ownedStoreIds || []).slice(0, 50),
          updatedAt: new Date().toISOString()
        })
      );
      return;
    }

    const payload: Record<string, unknown> = {
      uid: user.uid,
      email: (user.email || '').slice(0, 150),
      displayName: (user.displayName || '').slice(0, 100),
      phoneNumber: (user.phoneNumber || '').slice(0, 30),
      photoURL: (user.photoURL || '').slice(0, 1000),
      role: user.role,
      ownedStoreIds: (user.ownedStoreIds || []).slice(0, 50),
      updatedAt: new Date().toISOString()
    };
    if (user.createdAt) {
      payload.createdAt = user.createdAt;
    }
    await setDoc(userDocRef, stripUndefined(payload), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getUserProfileFromFirestore(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snapshot = await getDoc(doc(db, 'users', uid));
    if (snapshot.exists()) {
      return snapshot.data() as UserProfile;
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkAdminRecordInFirestore(uid: string): Promise<boolean> {
  if (!uid) return false;
  try {
    const snapshot = await getDoc(doc(db, 'admins', uid));
    return snapshot.exists();
  } catch {
    // Permission denied ou absence de document => non administrateur
    return false;
  }
}

/**
 * STORES SERVICE
 */
export function listenStores(
  onData: (
    stores: Store[],
    meta?: { lastDoc: QueryDocumentSnapshot<DocumentData> | null; size: number }
  ) => void,
  options?: { onlyActive?: boolean; ownerId?: string; limitCount?: number },
  onError?: (err: unknown) => void
): () => void {
  const path = 'stores';
  const maxDocs = Math.max(1, Math.min(200, options?.limitCount ?? 50));
  let q;
  if (options?.ownerId) {
    q = query(collection(db, 'stores'), where('ownerId', '==', options.ownerId), limit(maxDocs));
  } else if (options?.onlyActive) {
    q = query(collection(db, 'stores'), where('isActive', '==', true), limit(maxDocs));
  } else {
    q = query(collection(db, 'stores'), limit(maxDocs));
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const stores: Store[] = [];
      snapshot.forEach((docSnap) => {
        stores.push(docSnap.data() as Store);
      });
      const lastDoc = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;
      onData(stores, { lastDoc, size: snapshot.docs.length });
    },
    (error) => {
      console.warn(`Erreur écoute ${path} Firestore:`, error);
      if (onError) onError(error);
    }
  );
}

export async function fetchMoreStoresPage(
  cursorDoc: QueryDocumentSnapshot<DocumentData>,
  options?: { onlyActive?: boolean; limitCount?: number }
): Promise<{ stores: Store[]; lastDoc: QueryDocumentSnapshot<DocumentData> | null; size: number }> {
  const maxDocs = Math.max(1, Math.min(100, options?.limitCount ?? 30));
  try {
    const q = options?.onlyActive
      ? query(
          collection(db, 'stores'),
          where('isActive', '==', true),
          startAfter(cursorDoc),
          limit(maxDocs)
        )
      : query(collection(db, 'stores'), startAfter(cursorDoc), limit(maxDocs));

    const snapshot = await getDocs(q);
    const stores: Store[] = [];
    snapshot.forEach((docSnap) => {
      stores.push(docSnap.data() as Store);
    });
    const lastDoc = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;
    return { stores, lastDoc, size: snapshot.docs.length };
  } catch (err) {
    console.warn('Erreur pagination stores Firestore:', err);
    return { stores: [], lastDoc: null, size: 0 };
  }
}

export async function getStoreBySlugOnce(slug: string, isAdminUser: boolean = false): Promise<Store | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) return null;
  try {
    const q = isAdminUser
      ? query(collection(db, 'stores'), where('slug', '==', cleanSlug), limit(1))
      : query(
          collection(db, 'stores'),
          where('slug', '==', cleanSlug),
          where('isActive', '==', true),
          limit(1)
        );
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    return snapshot.docs[0].data() as Store;
  } catch (err) {
    console.warn(`Erreur recherche boutique par slug (${cleanSlug}):`, err);
    return null;
  }
}

export async function checkStoreSlugAvailability(
  slug: string,
  excludeStoreId?: string
): Promise<boolean> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) return false;

  try {
    const slugSnap = await getDoc(doc(db, 'storeSlugs', cleanSlug));
    if (slugSnap.exists()) {
      const ownerStoreId = (slugSnap.data() as { storeId?: string })?.storeId;
      if (!excludeStoreId || ownerStoreId !== excludeStoreId) {
        return false;
      }
    }
  } catch {
    // Fallback sur la vérification par requête /stores si /storeSlugs n'est pas encore déployé
  }

  const existingStore = await getStoreBySlugOnce(cleanSlug, false);
  if (existingStore && (!excludeStoreId || existingStore.id !== excludeStoreId)) {
    return false;
  }
  return true;
}

export async function getStorePrivateMetricsOnce(storeId: string): Promise<StorePrivateMetrics | null> {
  try {
    const snap = await getDoc(doc(db, 'stores', storeId, 'private', 'metrics'));
    return snap.exists() ? (snap.data() as StorePrivateMetrics) : null;
  } catch (err) {
    console.warn(`Erreur lecture métriques privées (${storeId}):`, err);
    return null;
  }
}

export function listenStorePrivateMetrics(
  storeId: string,
  onData: (metrics: StorePrivateMetrics | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `stores/${storeId}/private/metrics`;
  return onSnapshot(
    doc(db, 'stores', storeId, 'private', 'metrics'),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as StorePrivateMetrics) : null);
    },
    (error) => {
      console.warn(`Erreur écoute métriques privées (${path}):`, error);
      if (onError) onError(error);
    }
  );
}

export async function saveStoreToFirestore(
  store: Store,
  options?: { isUpdate?: boolean; isAdmin?: boolean }
): Promise<void> {
  const path = `stores/${store.id}`;
  const isUpdate = Boolean(options?.isUpdate);

  // Valide et nettoie strictement les 16 champs mutables avant tout appel réseau Firestore
  const sanitizedPatch = buildStoreSettingsUpdatePayload(store, store.updatedAt);

  try {
    if (isUpdate) {
      // updateDoc strict : évalue toujours allow update (renvoie not-found si absent)
      // et n'inclut jamais id, ownerId, ownerEmail, subscription, metrics, createdAt ni de clés héritées.
      await updateDoc(doc(db, 'stores', store.id), sanitizedPatch);
    } else {
      // Réservation atomique du slug global (/storeSlugs/{slug}) + création de la boutique (/stores/{id})
      const cleanSlug = sanitizedPatch.slug;
      const batch = writeBatch(db);
      batch.set(
        doc(db, 'stores', store.id),
        buildPublicStorePayload({
          ...store,
          ...sanitizedPatch
        })
      );
      batch.set(doc(db, 'storeSlugs', cleanSlug), {
        slug: cleanSlug,
        storeId: store.id,
        ownerId: store.ownerId,
        createdAt: store.createdAt || sanitizedPatch.updatedAt
      });
      await batch.commit();
    }
    // H3: /stores/{storeId}/private/metrics est strictement initialisé et incrémenté côté serveur Admin SDK.
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateStoreSubscriptionInFirestore(
  storeId: string,
  subscription: StoreSubscription
): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      subscription: stripUndefined(subscription),
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleStoreActiveInFirestore(
  storeId: string,
  isActive: boolean
): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      isActive,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStoreFromFirestore(storeId: string, slug?: string): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    if (slug && /^[a-z0-9-]+$/.test(slug.trim().toLowerCase())) {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'stores', storeId));
      batch.delete(doc(db, 'storeSlugs', slug.trim().toLowerCase()));
      await batch.commit();
    } else {
      await deleteDoc(doc(db, 'stores', storeId));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * PRODUCTS SERVICE (Subcollection /stores/{storeId}/products/{productId})
 */
export function listenProductsForStore(
  storeId: string,
  onData: (products: Product[]) => void,
  canManageStore: boolean = false,
  onError?: (err: unknown) => void
): () => void {
  const path = `stores/${storeId}/products`;
  const q = canManageStore
    ? query(collection(db, 'stores', storeId, 'products'), limit(200))
    : query(collection(db, 'stores', storeId, 'products'), where('isPublished', '==', true), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const prods: Product[] = [];
      snapshot.forEach((docSnap) => {
        prods.push(docSnap.data() as Product);
      });
      onData(prods);
    },
    (error) => {
      console.warn(`Erreur écoute produits (${path}):`, error);
      if (onError) onError(error);
    }
  );
}

export async function saveProductToFirestore(product: Product): Promise<void> {
  const path = `stores/${product.storeId}/products/${product.id}`;
  try {
    await setDoc(
      doc(db, 'stores', product.storeId, 'products', product.id),
      stripUndefined(product),
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteProductFromFirestore(storeId: string, productId: string): Promise<void> {
  const path = `stores/${storeId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * ORDERS SERVICE (Subcollection /stores/{storeId}/orders/{orderId} + Zero-PII /orderTracking/{orderCode})
 */
export function listenOrdersForStore(
  storeId: string,
  onData: (orders: Order[], meta?: { fromCache: boolean; hasPendingWrites: boolean }) => void,
  onError?: (err: unknown) => void,
  limitCount: number = 60
): () => void {
  const path = `stores/${storeId}/orders`;
  const q = query(
    collection(db, 'stores', storeId, 'orders'),
    orderBy('createdAt', 'desc'),
    limit(Math.max(1, Math.min(200, limitCount)))
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const orders: Order[] = [];
      snapshot.forEach((docSnap) => {
        orders.push(docSnap.data() as Order);
      });
      orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(orders, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites
      });
    },
    (error) => {
      console.warn(`Erreur écoute commandes (${path}):`, error);
      if (onError) onError(error);
    }
  );
}

export function listenOrdersForCustomer(
  storeId: string,
  customerId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `stores/${storeId}/orders`;
  const q = query(
    collection(db, 'stores', storeId, 'orders'),
    where('customerId', '==', customerId),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const orders: Order[] = [];
      snapshot.forEach((docSnap) => {
        orders.push(docSnap.data() as Order);
      });
      orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(orders);
    },
    (error) => {
      console.warn(`Erreur écoute commandes client (${path}):`, error);
      if (onError) onError(error);
    }
  );
}

export function listenOrderTrackingByCode(
  orderCode: string,
  onData: (tracking: OrderTrackingInfo | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const cleanCode = orderCode.trim().toUpperCase();
  if (!cleanCode || !/^[a-zA-Z0-9_-]{4,20}$/.test(cleanCode)) {
    onData(null);
    return () => {};
  }
  const path = `orderTracking/${cleanCode}`;
  return onSnapshot(
    doc(db, 'orderTracking', cleanCode),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as OrderTrackingInfo) : null);
    },
    (error) => {
      console.warn(`Erreur suivi commande (${path}):`, error);
      if (onError) onError(error);
    }
  );
}

// H2 & H4: La création et la transition des commandes + orderTracking + private/metrics
// sont exécutées atomiquement côté serveur Admin SDK (/api/orders/verify et /api/orders/transition).

/**
 * REVIEWS SERVICE
 */
export function listenReviewsForStore(
  storeId: string,
  onData: (reviews: Review[]) => void,
  canManageStore: boolean = false,
  onError?: (err: unknown) => void
): () => void {
  const path = `stores/${storeId}/reviews`;
  const q = canManageStore
    ? query(collection(db, 'stores', storeId, 'reviews'), limit(100))
    : query(collection(db, 'stores', storeId, 'reviews'), where('isPublished', '==', true), limit(40));

  return onSnapshot(
    q,
    (snapshot) => {
      const reviews: Review[] = [];
      snapshot.forEach((docSnap) => {
        reviews.push(docSnap.data() as Review);
      });
      reviews.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(reviews);
    },
    (error) => {
      console.warn(`Erreur écoute avis (${path}):`, error);
      if (onError) onError(error);
    }
  );
}

export async function addReviewToFirestore(review: Review): Promise<void> {
  const path = `stores/${review.storeId}/reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'stores', review.storeId, 'reviews', review.id), stripUndefined(review));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * SUBSCRIPTION PAYMENTS SERVICE (Flooz / Mixx)
 */
export function listenSubscriptionPayments(
  onData: (payments: SubscriptionPayment[]) => void,
  userId?: string,
  isAdminUser?: boolean,
  onError?: (err: unknown) => void,
  limitCount: number = 60
): () => void {
  const path = 'subscriptionPayments';
  if (!userId && !isAdminUser) {
    return () => {};
  }

  const maxDocs = Math.max(1, Math.min(200, limitCount));
  const q = isAdminUser
    ? query(collection(db, 'subscriptionPayments'), orderBy('createdAt', 'desc'), limit(maxDocs))
    : query(collection(db, 'subscriptionPayments'), where('merchantId', '==', userId), limit(Math.min(30, maxDocs)));

  return onSnapshot(
    q,
    (snapshot) => {
      const payments: SubscriptionPayment[] = [];
      snapshot.forEach((docSnap) => {
        payments.push(docSnap.data() as SubscriptionPayment);
      });
      payments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(payments);
    },
    (error) => {
      console.warn(`Erreur écoute abonnements (${path}):`, error);
      if (onError) onError(error);
    }
  );
}

// H5: Soumission, approbation et rejet des paiements Mobile Money sont exécutés atomiquement
// côté serveur Admin SDK avec verrou persistant /paymentReferences/{refKey}.

/**
 * INITIAL SEED / MIGRATION FROM LOCALSTORAGE TO FIRESTORE (Admin-only)
 */
export async function migrateLocalStorageToFirestore(data: {
  stores: Store[];
  products: Product[];
  orders: Order[];
  reviews: Review[];
  payments: SubscriptionPayment[];
}): Promise<{ migrated: boolean; count: number }> {
  try {
    const existingStores = await getDocs(query(collection(db, 'stores'), limit(1)));
    if (!existingStores.empty) {
      return { migrated: false, count: existingStores.size };
    }

    console.log('Migration initiale des données vers Firestore en cours...');
    const batch = writeBatch(db);
    let count = 0;

    const storeNameMap = new Map<string, string>();
    for (const store of data.stores) {
      storeNameMap.set(store.id, store.name);
      batch.set(doc(db, 'stores', store.id), buildPublicStorePayload(store));
      batch.set(
        doc(db, 'stores', store.id, 'private', 'metrics'),
        stripUndefined({
          storeId: store.id,
          ownerEmail: store.ownerEmail || '',
          totalOrders: store.metrics?.totalOrders ?? 0,
          totalRevenueXOF: store.metrics?.totalRevenueXOF ?? 0,
          updatedAt: new Date().toISOString()
        })
      );
      count += 2;
    }

    for (const prod of data.products) {
      batch.set(doc(db, 'stores', prod.storeId, 'products', prod.id), stripUndefined(prod));
      count++;
    }

    for (const order of data.orders) {
      batch.set(doc(db, 'stores', order.storeId, 'orders', order.id), stripUndefined(order));
      batch.set(
        doc(db, 'orderTracking', order.orderCode),
        buildTrackingPayload(order, storeNameMap.get(order.storeId) || 'Boutique MINISTORE')
      );
      count += 2;
    }

    for (const rev of data.reviews) {
      batch.set(doc(db, 'stores', rev.storeId, 'reviews', rev.id), stripUndefined(rev));
      count++;
    }

    for (const pay of data.payments) {
      batch.set(doc(db, 'subscriptionPayments', pay.id), stripUndefined(pay));
      count++;
    }

    await batch.commit();
    console.log(`Migration Firestore réussie : ${count} documents créés.`);
    return { migrated: true, count };
  } catch (err) {
    console.warn('Erreur lors de la migration vers Firestore:', err);
    return { migrated: false, count: 0 };
  }
}
