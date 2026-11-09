import React, { createContext, useContext, useEffect, useState } from 'react';
import { miniStoreEngine } from '../lib/storage';
import {
  addReviewToFirestore,
  approveSubscriptionPaymentInFirestore,
  createOrderInFirestore,
  deleteProductFromFirestore,
  deleteStoreFromFirestore,
  listenOrdersForStore,
  listenProductsForStore,
  listenReviewsForStore,
  listenStores,
  listenSubscriptionPayments,
  migrateLocalStorageToFirestore,
  rejectSubscriptionPaymentInFirestore,
  saveProductToFirestore,
  saveStoreToFirestore,
  submitSubscriptionPaymentToFirestore,
  updateOrderStatusWithTransaction
} from '../lib/firestoreService';
import {
  CartItem,
  Order,
  OrderStatus,
  Product,
  ProductVariant,
  Review,
  Store,
  SubscriptionPayment,
  UserRole
} from '../types';
import { useAuth } from './AuthContext';

type ActiveView =
  | { type: 'home' }
  | { type: 'store_public'; slug: string }
  | { type: 'order_tracking'; orderCode: string }
  | { type: 'merchant_dashboard'; tab?: 'overview' | 'products' | 'orders' | 'subscription' | 'settings' }
  | { type: 'admin_dashboard'; tab?: 'payments' | 'stores' | 'metrics' }
  | { type: 'auth'; mode?: 'login' | 'register'; defaultRole?: UserRole }
  | { type: 'privacy_policy' }
  | { type: 'data_deletion' };

function getViewFromPath(pathname: string): ActiveView {
  if (pathname === '/politique-confidentialite') {
    return { type: 'privacy_policy' };
  }
  if (pathname === '/suppression-donnees') {
    return { type: 'data_deletion' };
  }
  if (pathname.startsWith('/boutique/')) {
    const slug = pathname.replace('/boutique/', '').trim();
    if (slug) return { type: 'store_public', slug };
  }
  if (pathname.startsWith('/suivi/')) {
    const orderCode = pathname.replace('/suivi/', '').trim();
    if (orderCode) return { type: 'order_tracking', orderCode };
  }
  return { type: 'home' };
}

function getPathFromView(view: ActiveView): string {
  switch (view.type) {
    case 'privacy_policy':
      return '/politique-confidentialite';
    case 'data_deletion':
      return '/suppression-donnees';
    case 'store_public':
      return `/boutique/${view.slug}`;
    case 'order_tracking':
      return `/suivi/${view.orderCode}`;
    case 'home':
    default:
      return '/';
  }
}

interface StoreContextType {
  activeView: ActiveView;
  navigateTo: (view: ActiveView) => void;
  stores: Store[];
  activeMerchantStore: Store | null;
  setActiveMerchantStoreId: (id: string) => void;
  products: Product[];
  orders: Order[];
  reviews: Review[];
  payments: SubscriptionPayment[];
  cart: CartItem[];
  cartCount: number;
  cartTotalXOF: number;
  addToCart: (product: Product, quantity?: number, selectedVariant?: ProductVariant, selectedOptions?: Record<string, string>) => void;
  updateCartQuantity: (index: number, quantity: number) => void;
  removeFromCart: (index: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  // Mutations
  saveStore: (data: Parameters<typeof miniStoreEngine.saveStore>[0]) => Store;
  saveProduct: (data: Parameters<typeof miniStoreEngine.saveProduct>[0]) => Product;
  deleteProduct: (id: string) => void;
  createOrder: (data: Parameters<typeof miniStoreEngine.createOrder>[0]) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus, reason?: string) => Promise<Order>;
  submitPaymentProof: (data: Parameters<typeof miniStoreEngine.submitSubscriptionPayment>[0]) => SubscriptionPayment;
  approvePayment: (paymentId: string) => void;
  rejectPayment: (paymentId: string, reason: string) => void;
  togglePilot: (storeId: string, enable: boolean) => void;
  addReview: (data: Parameters<typeof miniStoreEngine.addReview>[0]) => Review;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, firebaseUser, isAdmin, isMerchant, isFirebaseConnected } = useAuth();

  const [activeView, setActiveView] = useState<ActiveView>(() => {
    if (typeof window !== 'undefined' && window.location) {
      return getViewFromPath(window.location.pathname);
    }
    return { type: 'home' };
  });

  // Listen to browser navigation (back/forward and deep links)
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        setActiveView(getViewFromPath(window.location.pathname));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [stores, setStores] = useState<Store[]>(() => miniStoreEngine.getStores());
  const [products, setProducts] = useState<Product[]>(() => miniStoreEngine.getProducts());
  const [orders, setOrders] = useState<Order[]>(() => miniStoreEngine.getOrders());
  const [reviews, setReviews] = useState<Review[]>(() => miniStoreEngine.getReviews());
  const [payments, setPayments] = useState<SubscriptionPayment[]>(() => miniStoreEngine.getPayments());
  const [wishlist, setWishlist] = useState<string[]>(() => miniStoreEngine.getWishlist());

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Selected store for merchant management
  const [activeMerchantStoreId, setActiveMerchantStoreId] = useState<string>(() => {
    const userStores = miniStoreEngine.getStoresByOwner('merchant_delali');
    return userStores.length > 0 ? userStores[0].id : 'store_lome_glamour';
  });

  // 1. Initial Migration & Seed to Firestore (Guarded by authenticated session)
  useEffect(() => {
    if (isFirebaseConnected && firebaseUser) {
      migrateLocalStorageToFirestore({
        stores: miniStoreEngine.getStores(),
        products: miniStoreEngine.getProducts(),
        orders: miniStoreEngine.getOrders(),
        reviews: miniStoreEngine.getReviews(),
        payments: miniStoreEngine.getPayments()
      }).then((res) => {
        if (res.migrated) {
          console.log(`Données locales migrées avec succès vers Cloud Firestore (${res.count} docs).`);
        }
      });
    }
  }, [isFirebaseConnected, firebaseUser]);

  // 2. Real-time Firestore Listeners with local cache fallback
  useEffect(() => {
    let unsubStores: (() => void) | undefined;
    let unsubPayments: (() => void) | undefined;

    if (isFirebaseConnected) {
      try {
        // Stores are public
        unsubStores = listenStores((cloudStores) => {
          if (cloudStores.length > 0) {
            setStores(cloudStores);
          }
        });

        // Protected collection: only query if authenticated
        if (firebaseUser) {
          unsubPayments = listenSubscriptionPayments(
            (cloudPayments) => {
              if (cloudPayments.length > 0) {
                setPayments(cloudPayments);
              }
            },
            firebaseUser.uid,
            isAdmin
          );
        }
      } catch (e) {
        console.warn('Fallback aux données locales:', e);
      }
    }

    // Storage engine subscription (offline / immediate updates)
    const unsubscribeLocal = miniStoreEngine.subscribe(() => {
      setStores([...miniStoreEngine.getStores()]);
      setProducts([...miniStoreEngine.getProducts()]);
      setOrders([...miniStoreEngine.getOrders()]);
      setReviews([...miniStoreEngine.getReviews()]);
      setPayments([...miniStoreEngine.getPayments()]);
      setWishlist([...miniStoreEngine.getWishlist()]);
    });

    return () => {
      if (unsubStores) unsubStores();
      if (unsubPayments) unsubPayments();
      unsubscribeLocal();
    };
  }, [isFirebaseConnected, firebaseUser, isAdmin]);

  // Sync active store products & orders when active store changes
  useEffect(() => {
    if (!activeMerchantStoreId || !isFirebaseConnected) return;

    let unsubProds: (() => void) | undefined;
    let unsubOrders: (() => void) | undefined;
    let unsubReviews: (() => void) | undefined;

    try {
      // Products are public catalog
      unsubProds = listenProductsForStore(activeMerchantStoreId, (cloudProds) => {
        if (cloudProds.length > 0) {
          setProducts((prev) => {
            const others = prev.filter((p) => p.storeId !== activeMerchantStoreId);
            return [...cloudProds, ...others];
          });
        }
      });

      // Reviews are public
      unsubReviews = listenReviewsForStore(activeMerchantStoreId, (cloudReviews) => {
        if (cloudReviews.length > 0) {
          setReviews((prev) => {
            const others = prev.filter((r) => r.storeId !== activeMerchantStoreId);
            return [...cloudReviews, ...others];
          });
        }
      });

      // Protected collection: orders are private to store owner / admin
      if (firebaseUser && (isMerchant || isAdmin)) {
        unsubOrders = listenOrdersForStore(activeMerchantStoreId, (cloudOrders) => {
          if (cloudOrders.length > 0) {
            setOrders((prev) => {
              const others = prev.filter((o) => o.storeId !== activeMerchantStoreId);
              return [...cloudOrders, ...others];
            });
          }
        });
      }
    } catch (e) {
      console.warn('Erreur écoute sous-collections:', e);
    }

    return () => {
      if (unsubProds) unsubProds();
      if (unsubOrders) unsubOrders();
      if (unsubReviews) unsubReviews();
    };
  }, [activeMerchantStoreId, isFirebaseConnected]);

  // Sync active merchant store when current user changes
  useEffect(() => {
    if (currentUser) {
      const userStores = stores.filter((s) => s.ownerId === currentUser.uid);
      if (userStores.length > 0) {
        setActiveMerchantStoreId(userStores[0].id);
      } else if (isAdmin) {
        setActiveMerchantStoreId('store_lome_glamour');
      }
    }
  }, [currentUser, isAdmin, stores]);

  const activeMerchantStore = stores.find((s) => s.id === activeMerchantStoreId) || stores[0] || null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const navigateTo = (view: ActiveView, updateHistory = true) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (updateHistory && typeof window !== 'undefined' && window.history) {
      const targetPath = getPathFromView(view);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(view, '', targetPath);
      }
    }
  };

  // Cart operations
  const addToCart = (
    product: Product,
    quantity = 1,
    selectedVariant?: ProductVariant,
    selectedOptions?: Record<string, string>
  ) => {
    const price = selectedVariant?.priceXOF || product.priceXOF;

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.selectedVariant?.id === selectedVariant?.id
      );

      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx].quantity += quantity;
        return next;
      }

      return [
        ...prev,
        {
          product,
          selectedVariant,
          selectedOptions,
          quantity,
          unitPriceXOF: price
        }
      ];
    });

    showToast(`✓ "${product.title}" ajouté au panier`);
  };

  const updateCartQuantity = (index: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(index);
      return;
    }
    setCart((prev) => {
      const next = [...prev];
      next[index].quantity = quantity;
      return next;
    });
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotalXOF = cart.reduce((sum, item) => sum + item.unitPriceXOF * item.quantity, 0);

  const toggleWishlist = (productId: string) => {
    const isFav = miniStoreEngine.toggleWishlist(productId);
    showToast(isFav ? 'Ajouté à vos favoris' : 'Retiré de vos favoris');
  };

  // MUTATIONS (DUAL WRITE FIRESTORE + LOCAL CACHE)
  const saveStore = (data: Parameters<typeof miniStoreEngine.saveStore>[0]) => {
    const s = miniStoreEngine.saveStore(data);
    if (isFirebaseConnected) {
      saveStoreToFirestore(s).catch((err) =>
        console.warn('Erreur sauvegarde store Firestore:', err)
      );
    }
    showToast('Boutique enregistrée avec succès !');
    return s;
  };

  const saveProduct = (data: Parameters<typeof miniStoreEngine.saveProduct>[0]) => {
    const p = miniStoreEngine.saveProduct(data);
    if (isFirebaseConnected) {
      saveProductToFirestore(p).catch((err) =>
        console.warn('Erreur sauvegarde produit Firestore:', err)
      );
    }
    showToast('Produit enregistré avec succès !');
    return p;
  };

  const deleteProduct = (id: string) => {
    const prod = products.find((p) => p.id === id);
    miniStoreEngine.deleteProduct(id);
    if (isFirebaseConnected && prod) {
      deleteProductFromFirestore(prod.storeId, id).catch((err) =>
        console.warn('Erreur suppression produit Firestore:', err)
      );
    }
    showToast('Produit supprimé.');
  };

  const createOrder = (data: Parameters<typeof miniStoreEngine.createOrder>[0]) => {
    const ord = miniStoreEngine.createOrder(data);
    if (isFirebaseConnected) {
      createOrderInFirestore(ord).catch((err) =>
        console.warn('Erreur création commande Firestore:', err)
      );
    }
    clearCart();
    return ord;
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, reason?: string): Promise<Order> => {
    // 1. Update local storage engine for instant state
    const ord = miniStoreEngine.updateOrderStatus(orderId, status, reason);

    // 2. Perform atomic Firestore transaction for stock reservation and consistency
    if (isFirebaseConnected) {
      try {
        await updateOrderStatusWithTransaction(ord.storeId, orderId, status, reason);
      } catch (err) {
        console.warn('Erreur transaction Firestore de mise à jour de commande:', err);
      }
    }

    showToast(`Statut de la commande : ${status.toUpperCase()}`);
    return ord;
  };

  const submitPaymentProof = (data: Parameters<typeof miniStoreEngine.submitSubscriptionPayment>[0]) => {
    const p = miniStoreEngine.submitSubscriptionPayment(data);
    if (isFirebaseConnected) {
      submitSubscriptionPaymentToFirestore(p).catch((err) =>
        console.warn('Erreur envoi preuve de paiement Firestore:', err)
      );
    }
    showToast('Preuve de paiement soumise ! En attente de validation admin.');
    return p;
  };

  const approvePayment = (paymentId: string) => {
    const payment = payments.find((p) => p.id === paymentId);
    miniStoreEngine.approvePayment(paymentId, currentUser?.uid || 'admin_sys');
    if (isFirebaseConnected && payment) {
      approveSubscriptionPaymentInFirestore(
        paymentId,
        currentUser?.uid || 'admin_sys',
        payment.storeId,
        payment.plan,
        payment.period
      ).catch((err) => console.warn('Erreur approbation Firestore:', err));
    }
    showToast('Paiement approuvé ! Abonnement commerçant activé.');
  };

  const rejectPayment = (paymentId: string, reason: string) => {
    miniStoreEngine.rejectPayment(paymentId, currentUser?.uid || 'admin_sys', reason);
    if (isFirebaseConnected) {
      rejectSubscriptionPaymentInFirestore(paymentId, currentUser?.uid || 'admin_sys', reason).catch(
        (err) => console.warn('Erreur rejet Firestore:', err)
      );
    }
    showToast('Paiement refusé.');
  };

  const togglePilot = (storeId: string, enable: boolean) => {
    miniStoreEngine.toggleStoreTrialPilot(storeId, enable);
    const store = stores.find((s) => s.id === storeId);
    if (isFirebaseConnected && store) {
      saveStoreToFirestore(store).catch((err) =>
        console.warn('Erreur sync pilote Firestore:', err)
      );
    }
    showToast(enable ? 'Pilote gratuit 30 jours activé pour la boutique' : 'Pilote désactivé');
  };

  const addReview = (data: Parameters<typeof miniStoreEngine.addReview>[0]) => {
    const r = miniStoreEngine.addReview(data);
    if (isFirebaseConnected) {
      addReviewToFirestore(r).catch((err) =>
        console.warn('Erreur ajout avis Firestore:', err)
      );
    }
    showToast('Merci ! Votre avis a été publié sur la boutique.');
    return r;
  };

  return (
    <StoreContext.Provider
      value={{
        activeView,
        navigateTo,
        stores,
        activeMerchantStore,
        setActiveMerchantStoreId,
        products,
        orders,
        reviews,
        payments,
        cart,
        cartCount,
        cartTotalXOF,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        wishlist,
        toggleWishlist,
        toastMessage,
        showToast,
        saveStore,
        saveProduct,
        deleteProduct,
        createOrder,
        updateOrderStatus,
        submitPaymentProof,
        approvePayment,
        rejectPayment,
        togglePilot,
        addReview
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
}
