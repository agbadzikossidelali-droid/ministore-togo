import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  runTransaction,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Order,
  OrderStatus,
  Product,
  Review,
  Store,
  SubscriptionPayment,
  UserProfile
} from '../types';

/**
 * USERS SERVICE
 */
export async function syncUserProfileToFirestore(user: UserProfile): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const userDocRef = doc(db, 'users', user.uid);
    await setDoc(userDocRef, {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || '',
      phoneNumber: user.phoneNumber || '',
      photoURL: user.photoURL || '',
      role: user.role,
      ownedStoreIds: user.ownedStoreIds || [],
      updatedAt: new Date().toISOString()
    }, { merge: true });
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

/**
 * STORES SERVICE
 */
export function listenStores(
  onData: (stores: Store[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'stores';
  const q = query(collection(db, 'stores'));
  return onSnapshot(
    q,
    (snapshot) => {
      const stores: Store[] = [];
      snapshot.forEach((docSnap) => {
        stores.push(docSnap.data() as Store);
      });
      onData(stores);
    },
    (error) => {
      console.warn('Erreur écoute stores Firestore:', error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveStoreToFirestore(store: Store): Promise<void> {
  const path = `stores/${store.id}`;
  try {
    await setDoc(doc(db, 'stores', store.id), store, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteStoreFromFirestore(storeId: string): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId));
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
  onError?: (err: unknown) => void
): () => void {
  const path = `stores/${storeId}/products`;
  const q = collection(db, 'stores', storeId, 'products');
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
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveProductToFirestore(product: Product): Promise<void> {
  const path = `stores/${product.storeId}/products/${product.id}`;
  try {
    await setDoc(doc(db, 'stores', product.storeId, 'products', product.id), product, { merge: true });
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
 * ORDERS SERVICE (Subcollection /stores/{storeId}/orders/{orderId})
 */
export function listenOrdersForStore(
  storeId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `stores/${storeId}/orders`;
  const q = collection(db, 'stores', storeId, 'orders');
  return onSnapshot(
    q,
    (snapshot) => {
      const orders: Order[] = [];
      snapshot.forEach((docSnap) => {
        orders.push(docSnap.data() as Order);
      });
      // Sort newest first
      orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(orders);
    },
    (error) => {
      console.warn(`Erreur écoute commandes (${path}):`, error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createOrderInFirestore(order: Order): Promise<void> {
  const path = `stores/${order.storeId}/orders/${order.id}`;
  try {
    await setDoc(doc(db, 'stores', order.storeId, 'orders', order.id), order);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * FIRESTORE TRANSACTION: ATOMIC STOCK RESERVATION / RESTORATION
 *
 * Guarantees that stock quantity can never go below 0 during concurrent checkouts,
 * and ensures that cancelled orders accurately return reserved quantities.
 */
export async function updateOrderStatusWithTransaction(
  storeId: string,
  orderId: string,
  newStatus: OrderStatus,
  rejectionReason?: string
): Promise<Order> {
  const orderRef = doc(db, 'stores', storeId, 'orders', orderId);

  return await runTransaction(db, async (transaction) => {
    const orderDoc = await transaction.get(orderRef);
    if (!orderDoc.exists()) {
      throw new Error('Commande non trouvée dans Firestore');
    }

    const orderData = orderDoc.data() as Order;
    const wasReserved = orderData.stockReserved;
    const prevStatus = orderData.status;

    // Load current product states in the transaction
    const productRefs = orderData.items.map((item) =>
      doc(db, 'stores', storeId, 'products', item.productId)
    );
    const productDocs = await Promise.all(productRefs.map((ref) => transaction.get(ref)));

    const productsMap = new Map<string, Product>();
    productDocs.forEach((pDoc) => {
      if (pDoc.exists()) {
        productsMap.set(pDoc.id, pDoc.data() as Product);
      }
    });

    // 1. CONFIRMATION -> RESERVE STOCK
    if (newStatus === 'confirmed' && !wasReserved) {
      for (const item of orderData.items) {
        const prod = productsMap.get(item.productId);
        if (!prod) continue;

        if (item.variantId && prod.variants) {
          const variant = prod.variants.find((v) => v.id === item.variantId);
          if (!variant || variant.stockQuantity < item.quantity) {
            throw new Error(`Stock insuffisant pour ${item.title}. Disponible: ${variant?.stockQuantity || 0}`);
          }
        } else {
          if (prod.stockQuantity < item.quantity) {
            throw new Error(`Stock insuffisant pour ${item.title}. Disponible: ${prod.stockQuantity}`);
          }
        }
      }

      // Update quantities
      for (const item of orderData.items) {
        const prod = productsMap.get(item.productId);
        if (!prod) continue;
        const pRef = doc(db, 'stores', storeId, 'products', item.productId);

        if (item.variantId && prod.variants) {
          const updatedVariants = prod.variants.map((v) => {
            if (v.id === item.variantId) {
              return {
                ...v,
                stockQuantity: v.stockQuantity - item.quantity,
                reservedQuantity: (v.reservedQuantity || 0) + item.quantity
              };
            }
            return v;
          });
          transaction.update(pRef, { variants: updatedVariants });
        } else {
          transaction.update(pRef, {
            stockQuantity: prod.stockQuantity - item.quantity,
            reservedQuantity: (prod.reservedQuantity || 0) + item.quantity
          });
        }
      }

      orderData.stockReserved = true;
    }

    // 2. CANCELLATION OR REJECTION -> RESTORE STOCK
    if ((newStatus === 'cancelled' || newStatus === 'rejected') && wasReserved) {
      for (const item of orderData.items) {
        const prod = productsMap.get(item.productId);
        if (!prod) continue;
        const pRef = doc(db, 'stores', storeId, 'products', item.productId);

        if (item.variantId && prod.variants) {
          const updatedVariants = prod.variants.map((v) => {
            if (v.id === item.variantId) {
              return {
                ...v,
                stockQuantity: v.stockQuantity + item.quantity,
                reservedQuantity: Math.max(0, (v.reservedQuantity || 0) - item.quantity)
              };
            }
            return v;
          });
          transaction.update(pRef, { variants: updatedVariants });
        } else {
          transaction.update(pRef, {
            stockQuantity: prod.stockQuantity + item.quantity,
            reservedQuantity: Math.max(0, (prod.reservedQuantity || 0) - item.quantity)
          });
        }
      }

      orderData.stockReserved = false;
    }

    // 3. FINAL DELIVERED / PICKED UP -> RELEASE RESERVATION
    if ((newStatus === 'delivered' || newStatus === 'picked_up') && prevStatus !== 'delivered' && prevStatus !== 'picked_up') {
      if (wasReserved) {
        for (const item of orderData.items) {
          const prod = productsMap.get(item.productId);
          if (!prod) continue;
          const pRef = doc(db, 'stores', storeId, 'products', item.productId);

          if (item.variantId && prod.variants) {
            const updatedVariants = prod.variants.map((v) => {
              if (v.id === item.variantId) {
                return {
                  ...v,
                  reservedQuantity: Math.max(0, (v.reservedQuantity || 0) - item.quantity)
                };
              }
              return v;
            });
            transaction.update(pRef, { variants: updatedVariants });
          } else {
            transaction.update(pRef, {
              reservedQuantity: Math.max(0, (prod.reservedQuantity || 0) - item.quantity)
            });
          }
        }
      }

      // Update store totalRevenueXOF metric
      const storeRef = doc(db, 'stores', storeId);
      const storeDoc = await transaction.get(storeRef);
      if (storeDoc.exists()) {
        const sData = storeDoc.data() as Store;
        const currentMetrics = sData.metrics || { totalOrders: 0, totalRevenueXOF: 0, profileViews: 0 };
        transaction.update(storeRef, {
          metrics: {
            ...currentMetrics,
            totalOrders: currentMetrics.totalOrders + 1,
            totalRevenueXOF: currentMetrics.totalRevenueXOF + orderData.totalXOF
          }
        });
      }
    }

    // Update order status in transaction
    const updatedOrder: Order = {
      ...orderData,
      status: newStatus,
      rejectionReason: rejectionReason || orderData.rejectionReason,
      updatedAt: new Date().toISOString()
    };

    transaction.set(orderRef, updatedOrder);
    return updatedOrder;
  });
}

/**
 * REVIEWS SERVICE
 */
export function listenReviewsForStore(
  storeId: string,
  onData: (reviews: Review[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `stores/${storeId}/reviews`;
  const q = collection(db, 'stores', storeId, 'reviews');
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
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addReviewToFirestore(review: Review): Promise<void> {
  const path = `stores/${review.storeId}/reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'stores', review.storeId, 'reviews', review.id), review);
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
  onError?: (err: unknown) => void
): () => void {
  const path = 'subscriptionPayments';
  if (!userId && !isAdminUser) {
    return () => {};
  }

  let q;
  if (isAdminUser) {
    q = query(collection(db, 'subscriptionPayments'));
  } else {
    q = query(collection(db, 'subscriptionPayments'), where('merchantId', '==', userId));
  }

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
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function submitSubscriptionPaymentToFirestore(payment: SubscriptionPayment): Promise<void> {
  const path = `subscriptionPayments/${payment.id}`;
  try {
    await setDoc(doc(db, 'subscriptionPayments', payment.id), payment);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function approveSubscriptionPaymentInFirestore(
  paymentId: string,
  adminId: string,
  storeId: string,
  plan: 'starter' | 'business',
  period: 'monthly' | 'yearly'
): Promise<void> {
  const paymentRef = doc(db, 'subscriptionPayments', paymentId);
  const storeRef = doc(db, 'stores', storeId);

  const months = period === 'yearly' ? 12 : 1;
  const expiryDate = new Date();
  expiryDate.setMonth(expiryDate.getMonth() + months);

  const batch = writeBatch(db);
  batch.update(paymentRef, {
    status: 'approved',
    reviewedByAdminId: adminId,
    reviewedAt: new Date().toISOString()
  });

  batch.update(storeRef, {
    'subscription.plan': plan,
    'subscription.status': 'active',
    'subscription.billingCycle': period,
    'subscription.currentPeriodEnd': expiryDate.toISOString(),
    'subscription.paymentStatus': 'paid'
  });

  await batch.commit();
}

export async function rejectSubscriptionPaymentInFirestore(
  paymentId: string,
  adminId: string,
  reason: string
): Promise<void> {
  const paymentRef = doc(db, 'subscriptionPayments', paymentId);
  await setDoc(
    paymentRef,
    {
      status: 'rejected',
      reviewedByAdminId: adminId,
      reviewedAt: new Date().toISOString(),
      rejectionReason: reason
    },
    { merge: true }
  );
}

/**
 * INITIAL SEED / MIGRATION FROM LOCALSTORAGE TO FIRESTORE
 *
 * Ensures existing stores, products, orders, and payments created in local storage
 * are automatically migrated into the new Cloud Firestore collections without data loss.
 */
export async function migrateLocalStorageToFirestore(data: {
  stores: Store[];
  products: Product[];
  orders: Order[];
  reviews: Review[];
  payments: SubscriptionPayment[];
}): Promise<{ migrated: boolean; count: number }> {
  try {
    const existingStores = await getDocs(collection(db, 'stores'));
    if (!existingStores.empty) {
      return { migrated: false, count: existingStores.size };
    }

    console.log('Migration initiale des données vers Firestore en cours...');
    const batch = writeBatch(db);
    let count = 0;

    // Migrate Stores
    for (const store of data.stores) {
      batch.set(doc(db, 'stores', store.id), store);
      count++;
    }

    // Migrate Products into their subcollections
    for (const prod of data.products) {
      batch.set(doc(db, 'stores', prod.storeId, 'products', prod.id), prod);
      count++;
    }

    // Migrate Orders
    for (const order of data.orders) {
      batch.set(doc(db, 'stores', order.storeId, 'orders', order.id), order);
      count++;
    }

    // Migrate Reviews
    for (const rev of data.reviews) {
      batch.set(doc(db, 'stores', rev.storeId, 'reviews', rev.id), rev);
      count++;
    }

    // Migrate Subscription Payments
    for (const pay of data.payments) {
      batch.set(doc(db, 'subscriptionPayments', pay.id), pay);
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
