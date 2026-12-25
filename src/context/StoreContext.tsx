import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  PILOT_PAYMENTS_DISABLED_MESSAGE,
  readRuntimeSubscriptionPaymentsFlag,
  resolveSubscriptionPaymentsEnabled
} from '../config/paymentConfig';
import { getPlanAmountXOF, SUBSCRIPTION_PLANS } from '../config/pricingPlans';
import { validatePaymentSubmissionPayload } from '../lib/paymentSecurity';
import {
  buildFreeSubscription,
  buildPilotTrialSubscription,
  resolveEffectiveSubscription
} from '../lib/subscriptionUtils';
import { applyClientSeoMeta } from '../lib/seoMeta';
import {
  buildDefaultSeoMeta,
  buildProductSeoMeta,
  buildStoreSeoMeta,
  parsePublicStorefrontPath
} from '../lib/seoMetaBuilders';
import { isValidPublicImageUrl } from '../lib/urlValidation';
import { formatStoreSaveFirestoreError, sanitizeStoreSlug } from '../lib/storePayload';
import { canViewerAccessStorePrivateMetrics } from '../lib/authSecurity';
import {
  getBrowserNotificationPermission,
  getOrderAlertPreferences,
  playNewOrderChime,
  requestBrowserNotificationPermission,
  saveOrderAlertPreferences,
  showOrderBrowserNotification,
  type BrowserNotificationPermissionState,
  type OrderAlertPreferences
} from '../lib/orderNotifications';
import {
  clearAllMerchantOrdersCaches,
  loadMerchantOrdersCache,
  saveMerchantOrdersCache
} from '../lib/offlineOrdersCache';
import { miniStoreEngine } from '../lib/storage';
import {
  addReviewToFirestore,
  checkStoreSlugAvailability,
  deleteProductFromFirestore,
  fetchMoreStoresPage,
  getStoreBySlugOnce,
  getStorePrivateMetricsOnce,
  listenOrdersForCustomer,
  listenOrdersForStore,
  listenProductsForStore,
  listenReviewsForStore,
  listenStorePrivateMetrics,
  listenStores,
  listenSubscriptionPayments,
  migrateLocalStorageToFirestore,
  saveProductToFirestore,
  saveStoreToFirestore,
  toggleStoreActiveInFirestore,
  updateStoreSubscriptionInFirestore
} from '../lib/firestoreService';
import {
  CartItem,
  Order,
  OrderStatus,
  Product,
  ProductVariant,
  Review,
  Store,
  StorePrivateMetrics,
  StoreSector,
  StoreSubscription,
  SubscriptionPayment,
  UserRole,
  WishlistItemSnapshot
} from '../types';
import { useAuth } from './AuthContext';

export type ActiveView =
  | { type: 'home'; section?: 'market' | 'stores' | 'sell' | 'pricing' }
  | { type: 'store_public'; slug: string; productId?: string }
  | { type: 'order_tracking'; orderCode: string }
  | { type: 'merchant_dashboard'; tab?: 'overview' | 'products' | 'orders' | 'subscription' | 'settings' | 'faq' }
  | { type: 'admin_dashboard'; tab?: 'payments' | 'stores' | 'metrics' }
  | { type: 'account' }
  | { type: 'auth'; mode?: 'login' | 'register'; defaultRole?: UserRole }
  | { type: 'privacy_policy' }
  | { type: 'data_deletion' };

function getViewFromPath(pathname: string): ActiveView {
  if (pathname === '/boutiques' || pathname === '/boutiques/') {
    return { type: 'home', section: 'stores' };
  }
  if (pathname === '/vendre' || pathname === '/vendre/') {
    return { type: 'home', section: 'sell' };
  }
  if (
    pathname === '/tarifs' ||
    pathname === '/tarifs/' ||
    pathname === '/abonnements' ||
    pathname === '/abonnements/'
  ) {
    return { type: 'home', section: 'pricing' };
  }
  if (pathname === '/compte') {
    return { type: 'account' };
  }
  if (pathname === '/politique-confidentialite') {
    return { type: 'privacy_policy' };
  }
  if (pathname === '/suppression-donnees') {
    return { type: 'data_deletion' };
  }
  const storefrontRoute = parsePublicStorefrontPath(pathname);
  if (storefrontRoute) {
    return storefrontRoute.kind === 'product'
      ? { type: 'store_public', slug: storefrontRoute.slug, productId: storefrontRoute.productId }
      : { type: 'store_public', slug: storefrontRoute.slug };
  }
  if (pathname.startsWith('/boutique/')) {
    const slug = pathname.replace('/boutique/', '').split('/')[0]?.trim();
    if (slug) return { type: 'store_public', slug };
  }
  if (pathname === '/suivi' || pathname === '/suivi/') {
    return { type: 'order_tracking', orderCode: '' };
  }
  if (pathname.startsWith('/suivi/')) {
    const orderCode = pathname.replace('/suivi/', '').trim();
    return { type: 'order_tracking', orderCode };
  }
  return { type: 'home', section: 'market' };
}

function getPathFromView(view: ActiveView): string {
  switch (view.type) {
    case 'account':
      return '/compte';
    case 'privacy_policy':
      return '/politique-confidentialite';
    case 'data_deletion':
      return '/suppression-donnees';
    case 'store_public':
      return view.productId
        ? `/boutique/${encodeURIComponent(view.slug)}/produit/${encodeURIComponent(view.productId)}`
        : `/boutique/${encodeURIComponent(view.slug)}`;
    case 'order_tracking':
      return view.orderCode ? `/suivi/${encodeURIComponent(view.orderCode)}` : '/suivi';
    case 'home':
      return view.section === 'stores'
        ? '/boutiques'
        : view.section === 'sell'
        ? '/vendre'
        : view.section === 'pricing'
        ? '/tarifs'
        : '/';
    default:
      return '/';
  }
}

const CUSTOMER_STORES_STORAGE_PREFIX = 'ministore_customer_stores_';

function readCustomerTrackedStores(uid?: string): string[] {
  if (!uid || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${CUSTOMER_STORES_STORAGE_PREFIX}${uid}`);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 10) : [];
  } catch {
    return [];
  }
}

function recordCustomerTrackedStore(uid: string | undefined, storeId: string): string[] {
  if (!uid || !storeId || typeof localStorage === 'undefined') return [];
  const current = readCustomerTrackedStores(uid);
  const next = Array.from(new Set([storeId, ...current])).slice(0, 10);
  try {
    localStorage.setItem(`${CUSTOMER_STORES_STORAGE_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export type CreateOrderInput = Parameters<typeof miniStoreEngine.createOrder>[0] & {
  deliveryZoneId?: string;
  promoCode?: string;
  clientRequestId?: string;
};

interface StoreContextType {
  activeView: ActiveView;
  navigateTo: (view: ActiveView) => void;
  stores: Store[];
  activeMerchantStore: Store | null;
  setActiveMerchantStoreId: (id: string) => void;
  hasMoreStores: boolean;
  isLoadingStores: boolean;
  isLoadingMoreStores: boolean;
  isStoreProductsLoading: (storeId: string) => boolean;
  loadMoreStores: () => void;
  syncCustomerOrdersForStore: (storeId: string) => void;
  serverNowOffsetMs: number;
  subscriptionPaymentsEnabled: boolean;
  isPilotPaymentsDisabled: boolean;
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
  wishlistItems: WishlistItemSnapshot[];
  isWishlistOpen: boolean;
  setIsWishlistOpen: (open: boolean) => void;
  toggleWishlist: (
    productId: string,
    snapshot?: Omit<WishlistItemSnapshot, 'productId' | 'savedAt'>
  ) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  latestNewOrderAlert: {
    order: Order;
    storeName: string;
    triggeredAt: number;
    isTest?: boolean;
  } | null;
  orderAlertPrefs: OrderAlertPreferences;
  browserNotificationPermission: BrowserNotificationPermissionState;
  setOrderSoundEnabled: (enabled: boolean) => void;
  toggleBrowserOrderAlerts: () => Promise<void>;
  dismissNewOrderAlert: () => void;
  testOrderAlert: () => void;
  // Mutations
  saveStore: (data: Parameters<typeof miniStoreEngine.saveStore>[0]) => Promise<Store>;
  saveProduct: (data: Parameters<typeof miniStoreEngine.saveProduct>[0]) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  createOrder: (data: CreateOrderInput) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus, reason?: string) => Promise<Order>;
  submitPaymentProof: (data: Parameters<typeof miniStoreEngine.submitSubscriptionPayment>[0]) => Promise<SubscriptionPayment>;
  approvePayment: (paymentId: string) => Promise<void>;
  rejectPayment: (paymentId: string, reason: string) => Promise<void>;
  togglePilot: (storeId: string, enable: boolean) => void;
  toggleStoreActive: (storeId: string, isActive: boolean) => Promise<void>;
  addReview: (data: Parameters<typeof miniStoreEngine.addReview>[0]) => Promise<Review>;
  // Shared Marketplace Navigation & Filters
  marketSector: StoreSector | 'all';
  setMarketSector: (sector: StoreSector | 'all') => void;
  marketSearchQuery: string;
  setMarketSearchQuery: (query: string) => void;
  marketCity: string;
  setMarketCity: (city: string) => void;
  marketSearchMode: 'products' | 'stores';
  setMarketSearchMode: (mode: 'products' | 'stores') => void;
  marketVerifiedOnly: boolean;
  setMarketVerifiedOnly: (verified: boolean) => void;
  isCategoryMenuOpen: boolean;
  setIsCategoryMenuOpen: (open: boolean) => void;
  resetMarketFilters: () => void;
  // Connectivity & Offline Orders Cache
  connectionStatus: 'online' | 'unstable' | 'offline';
  isCheckingConnection: boolean;
  ordersLastSyncedAtByStore: Record<string, string>;
  ordersUsingCacheByStore: Record<string, boolean>;
  checkConnectionNow: () => Promise<boolean>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, firebaseUser, isAdmin, isMerchant, isFirebaseConnected, authLoading } = useAuth();
  const canListAllStores = Boolean(!authLoading && firebaseUser && isAdmin);

  const [activeView, setActiveView] = useState<ActiveView>(() => {
    if (typeof window !== 'undefined' && window.location) {
      return getViewFromPath(window.location.pathname);
    }
    return { type: 'home' };
  });

  const [marketSector, setMarketSector] = useState<StoreSector | 'all'>('all');
  const [marketSearchQuery, setMarketSearchQuery] = useState<string>('');
  const [marketCity, setMarketCity] = useState<string>('all');
  const [marketSearchMode, setMarketSearchMode] = useState<'products' | 'stores'>('products');
  const [marketVerifiedOnly, setMarketVerifiedOnly] = useState<boolean>(false);
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState<boolean>(false);

  const [connectionStatus, setConnectionStatus] = useState<'online' | 'unstable' | 'offline'>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online'
  );
  const [isCheckingConnection, setIsCheckingConnection] = useState<boolean>(false);
  const [ordersLastSyncedAtByStore, setOrdersLastSyncedAtByStore] = useState<Record<string, string>>({});
  const [ordersUsingCacheByStore, setOrdersUsingCacheByStore] = useState<Record<string, boolean>>({});
  const [ordersSyncNonce, setOrdersSyncNonce] = useState<number>(0);
  const previousAuthUidRef = useRef<string | undefined>(undefined);

  // Clear private merchant orders cache on logout or account switch
  useEffect(() => {
    const currentUid = firebaseUser?.uid;
    if (previousAuthUidRef.current && previousAuthUidRef.current !== currentUid) {
      clearAllMerchantOrdersCaches();
      setOrdersLastSyncedAtByStore({});
      setOrdersUsingCacheByStore({});
    }
    previousAuthUidRef.current = currentUid;
  }, [firebaseUser?.uid]);

  // Listen to browser online/offline transitions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOffline = () => setConnectionStatus('offline');
    const handleOnline = () => {
      setConnectionStatus('online');
      setOrdersSyncNonce((n) => n + 1);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const checkConnectionNow = useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setConnectionStatus('offline');
      return false;
    }
    setIsCheckingConnection(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch('/api/health', {
        cache: 'no-store',
        signal: controller.signal
      });
      if (res.ok) {
        setConnectionStatus('online');
        setOrdersSyncNonce((n) => n + 1);
        return true;
      }
      setConnectionStatus('unstable');
      return false;
    } catch {
      setConnectionStatus(
        typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'unstable'
      );
      return false;
    } finally {
      window.clearTimeout(timeoutId);
      setIsCheckingConnection(false);
    }
  }, []);

  const resetMarketFilters = useCallback(() => {
    setMarketSector('all');
    setMarketSearchQuery('');
    setMarketCity('all');
    setMarketVerifiedOnly(false);
  }, []);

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

  const [rawStores, setRawStores] = useState<Store[]>(() => miniStoreEngine.getStores());
  const rawStoresRef = useRef<Store[]>(rawStores);
  rawStoresRef.current = rawStores;

  const lastStoreDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const loadedExtraPagesRef = useRef<number>(0);
  const isLoadingMoreStoresRef = useRef<boolean>(false);
  const hasReceivedCloudStoresRef = useRef<boolean>(false);
  const [hasMoreStores, setHasMoreStores] = useState<boolean>(false);
  const [isLoadingStores, setIsLoadingStores] = useState<boolean>(isFirebaseConnected);
  const [isLoadingMoreStores, setIsLoadingMoreStores] = useState<boolean>(false);
  const [loadedProductStoreIds, setLoadedProductStoreIds] = useState<Record<string, true>>({});
  const [privateMetricsByStore, setPrivateMetricsByStore] = useState<Record<string, StorePrivateMetrics>>({});
  const [serverSubscriptionPaymentsEnabled, setServerSubscriptionPaymentsEnabled] = useState<boolean | null>(() =>
    readRuntimeSubscriptionPaymentsFlag()
  );
  const subscriptionPaymentsEnabled = resolveSubscriptionPaymentsEnabled(serverSubscriptionPaymentsEnabled);
  const isPilotPaymentsDisabled = !subscriptionPaymentsEnabled;
  const isPilotPaymentsDisabledRef = useRef<boolean>(isPilotPaymentsDisabled);
  isPilotPaymentsDisabledRef.current = isPilotPaymentsDisabled;

  const [products, setProducts] = useState<Product[]>(() => miniStoreEngine.getProducts());
  const [orders, setOrders] = useState<Order[]>(() => miniStoreEngine.getOrders());
  const [reviews, setReviews] = useState<Review[]>(() => miniStoreEngine.getReviews());
  const [payments, setPayments] = useState<SubscriptionPayment[]>(() =>
    resolveSubscriptionPaymentsEnabled(readRuntimeSubscriptionPaymentsFlag()) ? miniStoreEngine.getPayments() : []
  );
  const [wishlist, setWishlist] = useState<string[]>(() => miniStoreEngine.getWishlist());
  const [wishlistItems, setWishlistItems] = useState<WishlistItemSnapshot[]>(() =>
    miniStoreEngine.getWishlistItems()
  );
  const [customerTrackedStoreIds, setCustomerTrackedStoreIds] = useState<string[]>([]);
  const [serverNowOffsetMs, setServerNowOffsetMs] = useState<number>(0);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [latestNewOrderAlert, setLatestNewOrderAlert] = useState<{
    order: Order;
    storeName: string;
    triggeredAt: number;
    isTest?: boolean;
  } | null>(null);
  const [orderAlertPrefs, setOrderAlertPrefs] = useState<OrderAlertPreferences>(() =>
    getOrderAlertPreferences()
  );
  const orderAlertPrefsRef = useRef<OrderAlertPreferences>(orderAlertPrefs);
  orderAlertPrefsRef.current = orderAlertPrefs;
  const [browserNotificationPermission, setBrowserNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() => getBrowserNotificationPermission());
  const hydratedOrderStoresRef = useRef<Set<string>>(new Set());
  const seenOrderIdsByStoreRef = useRef<Map<string, Set<string>>>(new Map());

  // Selected store for merchant management
  const [activeMerchantStoreId, setActiveMerchantStoreId] = useState<string>('');
  const migrationCheckedRef = useRef<boolean>(false);

  const triggerNewOrderAlert = useCallback(
    (order: Order, storeName: string, isTest = false) => {
      setLatestNewOrderAlert({
        order,
        storeName,
        triggeredAt: Date.now(),
        ...(isTest ? { isTest: true } : {})
      });
      if (orderAlertPrefsRef.current.soundEnabled) {
        playNewOrderChime();
      }
      if (orderAlertPrefsRef.current.browserEnabled) {
        void showOrderBrowserNotification(order, storeName);
      }
    },
    []
  );

  const setOrderSoundEnabled = useCallback((enabled: boolean) => {
    setOrderAlertPrefs((prev) => {
      const next = { ...prev, soundEnabled: enabled };
      saveOrderAlertPreferences(next);
      return next;
    });
    if (enabled) {
      playNewOrderChime();
    }
  }, []);

  const dismissNewOrderAlert = useCallback(() => {
    setLatestNewOrderAlert(null);
  }, []);

  // Charger la liste ciblée des boutiques où ce client a déjà commandé (évite le scan O(N) global)
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setCustomerTrackedStoreIds([]);
      return;
    }
    setCustomerTrackedStoreIds(readCustomerTrackedStores(firebaseUser.uid));
  }, [firebaseUser?.uid]);

  const syncCustomerOrdersForStore = useCallback(
    (storeId: string) => {
      if (!firebaseUser?.uid || !storeId) return;
      setCustomerTrackedStoreIds((prev) => {
        if (prev.includes(storeId)) return prev;
        return recordCustomerTrackedStore(firebaseUser.uid, storeId);
      });
    },
    [firebaseUser?.uid]
  );

  // Merge public stores with private metrics ONLY for authorized store owner or Super-Admin
  const stores = useMemo(() => {
    return rawStores.map((s) => {
      const canSeePrivate = canViewerAccessStorePrivateMetrics({
        hasFirebaseUser: Boolean(firebaseUser),
        firebaseUid: firebaseUser?.uid,
        isAdmin,
        storeOwnerId: s.ownerId
      });
      const priv = privateMetricsByStore[s.id];

      if (canSeePrivate) {
        return {
          ...s,
          ownerEmail: priv?.ownerEmail ?? s.ownerEmail ?? '',
          metrics: {
            ...s.metrics,
            totalOrders: priv?.totalOrders ?? s.metrics?.totalOrders ?? 0,
            totalRevenueXOF: priv?.totalRevenueXOF ?? s.metrics?.totalRevenueXOF ?? 0
          }
        };
      }

      // Public / non-owner view: strip PII & private revenue metrics
      return {
        ...s,
        ownerEmail: '',
        metrics: {
          ...s.metrics,
          totalOrders: 0,
          totalRevenueXOF: 0
        }
      };
    });
  }, [rawStores, privateMetricsByStore, isAdmin, firebaseUser]);

  // 1. Initial Migration & Seed to Firestore (Strictly Super-Admin only, max once per session)
  useEffect(() => {
    if (!authLoading && isFirebaseConnected && firebaseUser && isAdmin && !migrationCheckedRef.current) {
      migrationCheckedRef.current = true;
      migrateLocalStorageToFirestore({
        stores: miniStoreEngine.getStores(),
        products: miniStoreEngine.getProducts(),
        orders: miniStoreEngine.getOrders(),
        reviews: miniStoreEngine.getReviews(),
        payments: isPilotPaymentsDisabledRef.current ? [] : miniStoreEngine.getPayments()
      }).then((res) => {
        if (res.migrated) {
          console.log(`Données locales migrées avec succès vers Cloud Firestore (${res.count} docs).`);
        }
      });
    }
  }, [authLoading, isFirebaseConnected, firebaseUser, isAdmin]);

  // 2. Real-time Firestore Listeners (stores) bounded by limit() + pagination par curseur sans recréer les écouteurs
  useEffect(() => {
    let unsubStores: (() => void) | undefined;
    let unsubOwnStores: (() => void) | undefined;

    lastStoreDocRef.current = null;
    loadedExtraPagesRef.current = 0;

    let storesFallbackTimer: ReturnType<typeof setTimeout> | undefined;

    if (isFirebaseConnected) {
      if (!hasReceivedCloudStoresRef.current) {
        setIsLoadingStores(true);
        storesFallbackTimer = setTimeout(() => {
          setIsLoadingStores(false);
        }, 3500);
      }
      try {
        unsubStores = listenStores(
          (cloudStores, meta) => {
            hasReceivedCloudStoresRef.current = true;
            setIsLoadingStores(false);
            if (loadedExtraPagesRef.current === 0) {
              lastStoreDocRef.current = meta?.lastDoc ?? null;
              setHasMoreStores((meta?.size ?? cloudStores.length) >= 30 && Boolean(meta?.lastDoc));
            }
            if (cloudStores.length > 0) {
              setRawStores((prev) => {
                const map = new Map<string, Store>();
                if (loadedExtraPagesRef.current > 0) {
                  prev.forEach((ps) => map.set(ps.id, ps));
                }
                cloudStores.forEach((cs) => map.set(cs.id, cs));
                if (firebaseUser) {
                  prev.forEach((ps) => {
                    if (ps.ownerId === firebaseUser.uid && !map.has(ps.id)) {
                      map.set(ps.id, ps);
                    }
                  });
                }
                return Array.from(map.values());
              });
            }
          },
          { onlyActive: !canListAllStores, limitCount: 30 },
          () => {
            hasReceivedCloudStoresRef.current = true;
            setIsLoadingStores(false);
            setHasMoreStores(false);
          }
        );

        // Si commerçant connecté, écouter aussi ses propres boutiques (même inactives)
        if (!authLoading && firebaseUser && isMerchant && !isAdmin) {
          unsubOwnStores = listenStores(
            (ownStores) => {
              if (ownStores.length > 0) {
                setRawStores((prev) => {
                  const map = new Map<string, Store>();
                  prev.forEach((ps) => map.set(ps.id, ps));
                  ownStores.forEach((os) => map.set(os.id, os));
                  return Array.from(map.values());
                });
              }
            },
            { ownerId: firebaseUser.uid, limitCount: 25 }
          );
        }
      } catch (e) {
        setIsLoadingStores(false);
        console.warn('Fallback aux données locales:', e);
      }
    } else {
      setIsLoadingStores(false);
      setHasMoreStores(false);
    }

    // Storage engine subscription (favoris + mode local hors Firebase)
    const unsubscribeLocal = miniStoreEngine.subscribe(() => {
      setWishlist([...miniStoreEngine.getWishlist()]);
      setWishlistItems([...miniStoreEngine.getWishlistItems()]);
      if (!isFirebaseConnected) {
        setRawStores([...miniStoreEngine.getStores()]);
        setProducts([...miniStoreEngine.getProducts()]);
        setOrders([...miniStoreEngine.getOrders()]);
        setReviews([...miniStoreEngine.getReviews()]);
        setPayments(isPilotPaymentsDisabledRef.current ? [] : [...miniStoreEngine.getPayments()]);
      }
    });

    return () => {
      if (storesFallbackTimer) clearTimeout(storesFallbackTimer);
      if (unsubStores) unsubStores();
      if (unsubOwnStores) unsubOwnStores();
      unsubscribeLocal();
    };
  }, [isFirebaseConnected, firebaseUser, isAdmin, isMerchant, authLoading, canListAllStores]);

  // 2b. Écoute conditionnelle des paiements d'abonnements (strictement désactivée en mode pilote / ENABLE_SUBSCRIPTION_PAYMENTS=false)
  useEffect(() => {
    if (isPilotPaymentsDisabled) {
      setPayments([]);
      return;
    }

    if (!isFirebaseConnected) {
      setPayments([...miniStoreEngine.getPayments()]);
      return;
    }

    if (authLoading || !firebaseUser || (!isAdmin && !isMerchant)) {
      setPayments([]);
      return;
    }

    let unsubPayments: (() => void) | undefined;
    try {
      unsubPayments = listenSubscriptionPayments(
        (cloudPayments) => {
          setPayments(cloudPayments);
        },
        firebaseUser.uid,
        isAdmin,
        undefined,
        isAdmin ? 60 : 30
      );
    } catch (e) {
      console.warn('Fallback aux paiements locaux:', e);
    }

    return () => {
      if (unsubPayments) unsubPayments();
    };
  }, [isPilotPaymentsDisabled, isFirebaseConnected, authLoading, firebaseUser, isAdmin, isMerchant]);

  const loadMoreStores = useCallback(() => {
    if (!isFirebaseConnected || !lastStoreDocRef.current || isLoadingMoreStoresRef.current) {
      return;
    }
    isLoadingMoreStoresRef.current = true;
    setIsLoadingMoreStores(true);
    fetchMoreStoresPage(lastStoreDocRef.current, { onlyActive: !canListAllStores, limitCount: 30 })
      .then((res) => {
        if (res.stores.length > 0) {
          loadedExtraPagesRef.current += 1;
          setRawStores((prev) => {
            const map = new Map<string, Store>();
            prev.forEach((s) => map.set(s.id, s));
            res.stores.forEach((s) => map.set(s.id, s));
            return Array.from(map.values());
          });
        }
        if (res.lastDoc) {
          lastStoreDocRef.current = res.lastDoc;
        }
        setHasMoreStores(res.size >= 30 && Boolean(res.lastDoc));
      })
      .finally(() => {
        isLoadingMoreStoresRef.current = false;
        setIsLoadingMoreStores(false);
      });
  }, [isFirebaseConnected, canListAllStores]);

  const isStoreProductsLoading = useCallback(
    (storeId: string) => Boolean(isFirebaseConnected && storeId && !loadedProductStoreIds[storeId]),
    [isFirebaseConnected, loadedProductStoreIds]
  );

  // 3. Private metrics listeners — optimisé : uniquement les boutiques possédées ou la boutique active,
  // et chargement ponctuel (getDoc) côté Super-Admin uniquement à l'ouverture du dashboard Admin
  const ownedStoreIdsKey = useMemo(() => {
    if (!isFirebaseConnected || !firebaseUser || isAdmin) return '';
    return rawStores
      .filter((s) => s.ownerId === firebaseUser.uid)
      .map((s) => s.id)
      .sort()
      .join(',');
  }, [isFirebaseConnected, firebaseUser, isAdmin, rawStores]);

  useEffect(() => {
    const idsToListen = new Set<string>();
    if (ownedStoreIdsKey) {
      ownedStoreIdsKey.split(',').filter(Boolean).forEach((id) => idsToListen.add(id));
    }
    if (isAdmin && activeMerchantStoreId) {
      idsToListen.add(activeMerchantStoreId);
    }
    if (authLoading || !isFirebaseConnected || !firebaseUser || idsToListen.size === 0) {
      return;
    }

    const unsubs = Array.from(idsToListen).map((sId) =>
      listenStorePrivateMetrics(sId, (metrics) => {
        if (metrics) {
          setPrivateMetricsByStore((prev) => ({
            ...prev,
            [sId]: metrics
          }));
        }
      })
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authLoading, ownedStoreIdsKey, isAdmin, activeMerchantStoreId, isFirebaseConnected, firebaseUser]);

  // Pour le Super-Admin : charger à la demande les métriques privées lors de l'ouverture de l'admin_dashboard
  useEffect(() => {
    if (authLoading || !isFirebaseConnected || !firebaseUser || !isAdmin || activeView.type !== 'admin_dashboard') {
      return;
    }
    let cancelled = false;
    const idsToFetch = rawStoresRef.current
      .map((s) => s.id)
      .filter((id) => !privateMetricsByStore[id]);
    if (idsToFetch.length === 0) return;

    Promise.all(
      idsToFetch.slice(0, 50).map(async (id) => ({
        id,
        metrics: await getStorePrivateMetricsOnce(id)
      }))
    ).then((results) => {
      if (cancelled) return;
      setPrivateMetricsByStore((prev) => {
        const next = { ...prev };
        for (const r of results) {
          if (r.metrics) next[r.id] = r.metrics;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isFirebaseConnected, firebaseUser, isAdmin, activeView.type]);

  // Identify viewed public store ID so buyers browsing /boutique/:slug sync live products & reviews
  const viewedPublicStoreId = useMemo(() => {
    if (activeView.type !== 'store_public') return undefined;
    const match = rawStores.find(
      (s) => s.slug.toLowerCase() === activeView.slug.toLowerCase()
    );
    return match?.id;
  }, [activeView, rawStores]);

  // Recherche ciblée par slug si une boutique visitée directement n'est pas encore dans la première page chargée
  useEffect(() => {
    if (!isFirebaseConnected || activeView.type !== 'store_public') return;
    const targetSlug = activeView.slug.trim().toLowerCase();
    if (!targetSlug) return;
    const alreadyLoaded = rawStoresRef.current.some(
      (s) => s.slug.toLowerCase() === targetSlug
    );
    if (alreadyLoaded) return;

    let cancelled = false;
    getStoreBySlugOnce(targetSlug, canListAllStores).then((found) => {
      if (cancelled || !found) return;
      setRawStores((prev) => {
        if (prev.some((s) => s.id === found.id)) return prev;
        return [...prev, found];
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isFirebaseConnected, activeView, canListAllStores]);

  // Clés primitives stables (évite de recréer tous les listeners à chaque mise à jour de rawStores)
  const canManageActiveMerchantStore = useMemo(() => {
    if (authLoading || !activeMerchantStoreId || !firebaseUser) return false;
    if (isAdmin) return true;
    const meta = rawStores.find((s) => s.id === activeMerchantStoreId);
    return Boolean(isMerchant && meta?.ownerId === firebaseUser.uid);
  }, [authLoading, activeMerchantStoreId, firebaseUser, isAdmin, isMerchant, rawStores]);

  const canManageViewedPublicStore = useMemo(() => {
    if (authLoading || !viewedPublicStoreId || !firebaseUser) return false;
    if (isAdmin) return true;
    const meta = rawStores.find((s) => s.id === viewedPublicStoreId);
    return Boolean(isMerchant && meta?.ownerId === firebaseUser.uid);
  }, [authLoading, viewedPublicStoreId, firebaseUser, isAdmin, isMerchant, rawStores]);

  const customerStoreIdsKey = useMemo(() => {
    if (!firebaseUser || isAdmin) return '';
    const candidateIds = new Set<string>(customerTrackedStoreIds);
    if (viewedPublicStoreId && !canManageViewedPublicStore) {
      candidateIds.add(viewedPublicStoreId);
    }
    return Array.from(candidateIds).slice(0, 5).sort().join(',');
  }, [firebaseUser, isAdmin, customerTrackedStoreIds, viewedPublicStoreId, canManageViewedPublicStore]);

  // 4. Sync active & viewed store products, reviews, and authorized orders (sans dépendre de rawStores)
  useEffect(() => {
    if (!isFirebaseConnected) return;

    const targetConfigs: Array<{ storeId: string; canManage: boolean }> = [];
    if (activeMerchantStoreId) {
      targetConfigs.push({ storeId: activeMerchantStoreId, canManage: canManageActiveMerchantStore });
    }
    if (viewedPublicStoreId && viewedPublicStoreId !== activeMerchantStoreId) {
      targetConfigs.push({ storeId: viewedPublicStoreId, canManage: canManageViewedPublicStore });
    }

    const unsubscribers: (() => void)[] = [];

    try {
      for (const { storeId: sId, canManage: canManageStore } of targetConfigs) {
        unsubscribers.push(
          listenProductsForStore(
            sId,
            (cloudProds) => {
              setLoadedProductStoreIds((prev) => (prev[sId] ? prev : { ...prev, [sId]: true }));
              setProducts((prev) => {
                const others = prev.filter((p) => p.storeId !== sId);
                return [...cloudProds, ...others];
              });
            },
            canManageStore
          )
        );

        unsubscribers.push(
          listenReviewsForStore(
            sId,
            (cloudReviews) => {
              setReviews((prev) => {
                const others = prev.filter((r) => r.storeId !== sId);
                return [...cloudReviews, ...others];
              });
            },
            canManageStore
          )
        );
      }

      // Merchant / Admin: full order list ONLY for active store if authorized (with offline cache fallback)
      if (!authLoading && activeMerchantStoreId && firebaseUser && canManageActiveMerchantStore) {
        const listenedStoreId = activeMerchantStoreId;
        const ownerUid = firebaseUser.uid;
        hydratedOrderStoresRef.current.delete(listenedStoreId);
        seenOrderIdsByStoreRef.current.delete(listenedStoreId);

        // Immediately hydrate from local cache so merchant sees orders offline / on slow 2G/3G
        const cachedSnapshot = loadMerchantOrdersCache(ownerUid, listenedStoreId);
        if (cachedSnapshot && cachedSnapshot.orders.length > 0) {
          setOrders((prev) => {
            const others = prev.filter((o) => o.storeId !== listenedStoreId);
            return [...cachedSnapshot.orders, ...others];
          });
          setOrdersUsingCacheByStore((prev) => ({ ...prev, [listenedStoreId]: true }));
          if (cachedSnapshot.syncedAt) {
            setOrdersLastSyncedAtByStore((prev) => ({
              ...prev,
              [listenedStoreId]: cachedSnapshot.syncedAt
            }));
          }
          cachedSnapshot.orders.forEach((o) => {
            const seenSet = seenOrderIdsByStoreRef.current.get(listenedStoreId) ?? new Set<string>();
            seenSet.add(o.id);
            seenOrderIdsByStoreRef.current.set(listenedStoreId, seenSet);
          });
        }

        unsubscribers.push(
          listenOrdersForStore(
            listenedStoreId,
            (cloudOrders, meta) => {
              const isFromCache = Boolean(meta?.fromCache);

              // Never wipe non-empty local cache with an empty cache-only snapshot while offline
              if (isFromCache && cloudOrders.length === 0 && cachedSnapshot && cachedSnapshot.orders.length > 0) {
                setOrdersUsingCacheByStore((prev) => ({ ...prev, [listenedStoreId]: true }));
                return;
              }

              const seenSet = seenOrderIdsByStoreRef.current.get(listenedStoreId) ?? new Set<string>();
              if (!hydratedOrderStoresRef.current.has(listenedStoreId)) {
                cloudOrders.forEach((o) => seenSet.add(o.id));
                seenOrderIdsByStoreRef.current.set(listenedStoreId, seenSet);
                hydratedOrderStoresRef.current.add(listenedStoreId);
              } else {
                const newlyArrivedPending: Order[] = [];
                for (const ord of cloudOrders) {
                  if (!seenSet.has(ord.id)) {
                    seenSet.add(ord.id);
                    if (ord.status === 'pending') {
                      newlyArrivedPending.push(ord);
                    }
                  }
                }
                seenOrderIdsByStoreRef.current.set(listenedStoreId, seenSet);
                if (newlyArrivedPending.length > 0) {
                  const storeName =
                    rawStoresRef.current.find((s) => s.id === listenedStoreId)?.name || 'Votre boutique';
                  triggerNewOrderAlert(newlyArrivedPending[0], storeName);
                }
              }

              setOrders((prev) => {
                const others = prev.filter((o) => o.storeId !== listenedStoreId);
                return [...cloudOrders, ...others];
              });

              if (isFromCache) {
                setOrdersUsingCacheByStore((prev) => ({ ...prev, [listenedStoreId]: true }));
              } else {
                const syncedAt = saveMerchantOrdersCache(ownerUid, listenedStoreId, cloudOrders);
                setOrdersUsingCacheByStore((prev) => ({ ...prev, [listenedStoreId]: false }));
                setOrdersLastSyncedAtByStore((prev) => ({ ...prev, [listenedStoreId]: syncedAt }));
                if (typeof navigator === 'undefined' || navigator.onLine) {
                  setConnectionStatus('online');
                }
              }
            },
            (err) => {
              const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
              if (
                msg.includes('offline') ||
                msg.includes('network') ||
                msg.includes('unavailable') ||
                (typeof navigator !== 'undefined' && !navigator.onLine)
              ) {
                setConnectionStatus(
                  typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'unstable'
                );
              }
              setOrdersUsingCacheByStore((prev) => ({ ...prev, [listenedStoreId]: true }));
            }
          )
        );
      }

      // Customer orders: ciblé uniquement sur la boutique visitée ou les boutiques d'achat récentes (O(1))
      if (!authLoading && firebaseUser && !isAdmin && customerStoreIdsKey) {
        const storeIds = customerStoreIdsKey.split(',').filter(Boolean);
        for (const sId of storeIds) {
          if (sId === activeMerchantStoreId && canManageActiveMerchantStore) continue;
          unsubscribers.push(
            listenOrdersForCustomer(sId, firebaseUser.uid, (customerOrders) => {
              if (customerOrders.length > 0) {
                setOrders((prev) => {
                  const map = new Map<string, Order>();
                  prev.forEach((o) => map.set(o.id, o));
                  customerOrders.forEach((co) => map.set(co.id, co));
                  return Array.from(map.values()).sort(
                    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                  );
                });
              }
            })
          );
        }
      }
    } catch (e) {
      console.warn('Erreur écoute sous-collections:', e);
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [
    authLoading,
    activeMerchantStoreId,
    viewedPublicStoreId,
    canManageActiveMerchantStore,
    canManageViewedPublicStore,
    customerStoreIdsKey,
    isFirebaseConnected,
    firebaseUser?.uid,
    isAdmin,
    ordersSyncNonce
  ]);

  // Calibrage initial de l'horloge serveur UTC et synchronisation du flag runtime ENABLE_SUBSCRIPTION_PAYMENTS (fail-closed)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/health', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { serverNowIso?: string; subscriptionPaymentsEnabled?: boolean } | null) => {
        if (cancelled || !data) return;
        if (typeof data.subscriptionPaymentsEnabled === 'boolean') {
          setServerSubscriptionPaymentsEnabled(data.subscriptionPaymentsEnabled);
        }
        if (data.serverNowIso) {
          const serverMs = Date.parse(data.serverNowIso);
          if (Number.isFinite(serverMs)) {
            setServerNowOffsetMs(serverMs - Date.now());
          }
        }
      })
      .catch(() => {
        // Fallback horloge locale et mode pilote fail-closed si hors-ligne
      });
    return () => {
      cancelled = true;
    };
  }, [isFirebaseConnected]);

  // Synchronisation périodique de l'horloge serveur pour évaluer l'expiration d'essai / abonnement
  useEffect(() => {
    if (!isFirebaseConnected || !activeMerchantStoreId || activeView.type !== 'merchant_dashboard') {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const idToken = firebaseUser ? await firebaseUser.getIdToken() : '';
        const res = await fetch('/api/subscriptions/evaluate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
          },
          body: JSON.stringify({ storeId: activeMerchantStoreId })
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { serverNowIso?: string };
        if (data.serverNowIso) {
          const serverMs = Date.parse(data.serverNowIso);
          if (Number.isFinite(serverMs)) {
            setServerNowOffsetMs(serverMs - Date.now());
          }
        }
      } catch {
        // Fallback horloge locale si hors-ligne
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isFirebaseConnected, activeMerchantStoreId, activeView.type, firebaseUser]);

  // Sync active merchant store when current user changes (strict isolation: non-admins only see owned stores)
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid) {
      setActiveMerchantStoreId('');
      return;
    }

    if (isAdmin) {
      if (!activeMerchantStoreId || !stores.some((s) => s.id === activeMerchantStoreId)) {
        const own = stores.filter((s) => s.ownerId === uid);
        setActiveMerchantStoreId(own[0]?.id || stores[0]?.id || '');
      }
      return;
    }

    const userStores = stores.filter((s) => s.ownerId === uid);
    if (userStores.length === 0) {
      setActiveMerchantStoreId('');
    } else if (!userStores.some((s) => s.id === activeMerchantStoreId)) {
      setActiveMerchantStoreId(userStores[0].id);
    }
  }, [firebaseUser, isAdmin, stores, activeMerchantStoreId]);

  const activeMerchantStore = useMemo(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return null;
    if (isAdmin) {
      return stores.find((s) => s.id === activeMerchantStoreId) || stores[0] || null;
    }
    const userStores = stores.filter((s) => s.ownerId === uid);
    return userStores.find((s) => s.id === activeMerchantStoreId) || userStores[0] || null;
  }, [stores, activeMerchantStoreId, firebaseUser, isAdmin]);

  // Update browser document title, Open Graph, Twitter Card & Schema.org JSON-LD dynamically per route
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const origin = window.location.origin;
    const defaultMeta = buildDefaultSeoMeta(origin, window.location.pathname || '/');

    switch (activeView.type) {
      case 'store_public': {
        const st = stores.find((s) => s.slug.toLowerCase() === activeView.slug.toLowerCase());
        if (st && st.isActive) {
          if (activeView.productId) {
            const prod = products.find(
              (p) => p.id === activeView.productId && p.storeId === st.id && p.isPublished
            );
            if (prod) {
              applyClientSeoMeta(buildProductSeoMeta(prod, st, origin));
              return;
            }
            applyClientSeoMeta({
              ...buildStoreSeoMeta(st, origin),
              robots: 'noindex, follow'
            });
            return;
          }
          applyClientSeoMeta(buildStoreSeoMeta(st, origin));
          return;
        }
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'noindex, follow',
          title: st ? `${st.name} — MINISTORE Togo` : 'Boutique — MINISTORE Togo'
        });
        return;
      }
      case 'order_tracking':
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'noindex, nofollow',
          title: `Suivi commande #${activeView.orderCode} — MINISTORE Togo`
        });
        return;
      case 'merchant_dashboard':
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'noindex, nofollow',
          title: 'Espace Commerçant — MINISTORE Togo'
        });
        return;
      case 'admin_dashboard':
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'noindex, nofollow',
          title: 'Console Super-Admin — MINISTORE Togo'
        });
        return;
      case 'account':
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'noindex, nofollow',
          title: 'Mon Compte & Commandes — MINISTORE Togo'
        });
        return;
      case 'auth':
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'noindex, nofollow',
          title: 'Connexion & Inscription — MINISTORE Togo'
        });
        return;
      case 'privacy_policy':
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'index, follow',
          title: 'Politique de Confidentialité — MINISTORE Togo'
        });
        return;
      case 'data_deletion':
        applyClientSeoMeta({
          ...defaultMeta,
          robots: 'index, follow',
          title: 'Suppression des Données — MINISTORE Togo'
        });
        return;
      default:
        applyClientSeoMeta(defaultMeta);
    }
  }, [activeView, stores, products]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const navigateTo = (view: ActiveView, updateHistory = true) => {
    const isSameTopRoute =
      view.type === activeView.type &&
      (view.type !== 'store_public' ||
        (activeView.type === 'store_public' &&
          view.slug.toLowerCase() === activeView.slug.toLowerCase()));

    setActiveView(view);
    if (isSameTopRoute && view.type !== 'store_public') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (updateHistory && typeof window !== 'undefined' && window.history) {
      const targetPath = getPathFromView(view);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(view, '', targetPath);
      }
    }
  };

  // Cart operations (enforces single-store cart consistency & quantity bounds)
  const addToCart = (
    product: Product,
    quantity = 1,
    selectedVariant?: ProductVariant,
    selectedOptions?: Record<string, string>
  ) => {
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
      showToast('Quantité demandée invalide.');
      return;
    }

    if (cart.length > 0 && cart[0].product.storeId !== product.storeId) {
      const currentStoreName = stores.find((s) => s.id === cart[0].product.storeId)?.name || 'une autre boutique';
      showToast(`Votre panier contient déjà des articles de ${currentStoreName}. Finalisez ou videz-le d'abord.`);
      setIsCartOpen(true);
      return;
    }

    const availableStock = selectedVariant ? selectedVariant.stockQuantity : product.stockQuantity;
    const price = selectedVariant?.priceXOF || product.priceXOF;

    const existingItem = cart.find(
      (item) =>
        item.product.id === product.id &&
        item.selectedVariant?.id === selectedVariant?.id
    );
    const nextQty = (existingItem?.quantity || 0) + quantity;
    if (nextQty > availableStock) {
      showToast(`Stock insuffisant pour "${product.title}" (disponible : ${availableStock}).`);
      return;
    }
    if (nextQty > 50) {
      showToast('Quantité maximale par article atteinte (50 unités max).');
      return;
    }

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.selectedVariant?.id === selectedVariant?.id
      );

      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + quantity
        };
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
    if (!Number.isInteger(quantity) || quantity <= 0) {
      removeFromCart(index);
      return;
    }
    const target = cart[index];
    if (!target) return;
    const availableStock = target.selectedVariant
      ? target.selectedVariant.stockQuantity
      : target.product.stockQuantity;
    if (quantity > availableStock) {
      showToast(`Stock disponible limité à ${availableStock} unité(s).`);
      return;
    }
    if (quantity > 50) {
      showToast('Maximum 50 unités par article.');
      return;
    }
    setCart((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], quantity };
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

  const toggleWishlist = (
    productId: string,
    snapshot?: Omit<WishlistItemSnapshot, 'productId' | 'savedAt'>
  ) => {
    const isFav = miniStoreEngine.toggleWishlist(productId, snapshot);
    showToast(isFav ? 'Ajouté à vos favoris' : 'Retiré de vos favoris');
  };

  // MUTATIONS (FIRESTORE-CONFIRMED WRITE + ROLLBACK ON FAILURE)
  const saveStore = async (data: Parameters<typeof miniStoreEngine.saveStore>[0]): Promise<Store> => {
    if (data.logoUrl && !isValidPublicImageUrl(data.logoUrl)) {
      throw new Error('URL du logo invalide : utilisez une adresse sécurisée https:// ou téléversez une image.');
    }
    if (data.bannerUrl && !isValidPublicImageUrl(data.bannerUrl)) {
      throw new Error('URL de la bannière invalide : utilisez une adresse sécurisée https:// ou téléversez une image.');
    }

    const existingStore = data.id ? rawStores.find((s) => s.id === data.id) : undefined;
    const isUpdate = Boolean(existingStore);
    const effectiveOwnerId = firebaseUser && !isAdmin ? firebaseUser.uid : data.ownerId;

    if (!isUpdate && isFirebaseConnected && data.slug) {
      const cleanSlug = sanitizeStoreSlug(data.slug);
      if (cleanSlug.length < 2) {
        throw new Error('Identifiant URL de boutique invalide (minimum 2 caractères a-z, 0-9 ou -).');
      }
      const isAvailable = await checkStoreSlugAvailability(cleanSlug);
      if (!isAvailable) {
        throw new Error(`L’adresse « /boutique/${cleanSlug} » est déjà utilisée. Choisissez un autre identifiant.`);
      }
    }

    const s = miniStoreEngine.saveStore(
      {
        ...data,
        slug: sanitizeStoreSlug(data.slug),
        ownerId: effectiveOwnerId
      },
      existingStore
    );

    if (isFirebaseConnected) {
      try {
        await saveStoreToFirestore(s, { isUpdate, isAdmin });
        if (!isUpdate && firebaseUser) {
          try {
            const idToken = await firebaseUser.getIdToken();
            const resp = await fetch('/api/stores/init-private-metrics', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`
              },
              body: JSON.stringify({ storeId: s.id })
            });
            if (resp.ok) {
              const payload = (await resp.json().catch(() => ({}))) as { metrics?: StorePrivateMetrics };
              if (payload.metrics) {
                setPrivateMetricsByStore((prev) => ({ ...prev, [s.id]: payload.metrics! }));
              }
            }
          } catch (metricsErr) {
            console.warn('Initialisation différée des métriques privées:', metricsErr);
          }
        }
      } catch (err) {
        // Restaurer le cache localStorage sans faire osciller store.updatedAt dans React,
        // afin de préserver les visuels importés et les champs en cours dans le formulaire.
        if (existingStore) {
          try {
            miniStoreEngine.saveStore(existingStore, existingStore);
          } catch {
            // ignore cache restore error
          }
        } else {
          try {
            miniStoreEngine.deleteStore(s.id);
          } catch {
            // ignore cache cleanup error
          }
        }
        const msg = formatStoreSaveFirestoreError(err, { isUpdate });
        console.warn('Échec sauvegarde store Firestore (rollback localStorage appliqué):', msg);
        showToast(msg);
        throw new Error(msg);
      }
    }

    setRawStores((prev) => {
      const idx = prev.findIndex((item) => item.id === s.id);
      if (idx === -1) return [...prev, s];
      const next = [...prev];
      next[idx] = s;
      return next;
    });
    showToast('Boutique enregistrée avec succès !');
    return s;
  };

  const saveProduct = async (data: Parameters<typeof miniStoreEngine.saveProduct>[0]): Promise<Product> => {
    const targetStore = stores.find((s) => s.id === data.storeId);
    if (!targetStore) {
      throw new Error('Boutique introuvable');
    }
    if (firebaseUser && !isAdmin && targetStore.ownerId !== firebaseUser.uid) {
      throw new Error('Action non autorisée : vous n’êtes pas propriétaire de cette boutique.');
    }

    if (data.images && data.images.some((img) => !isValidPublicImageUrl(img.url || ''))) {
      throw new Error('Toutes les images produit doivent utiliser une URL sécurisée https:// ou un téléversement Cloudinary.');
    }

    const effectiveNowMs = Date.now() + serverNowOffsetMs;
    const effectiveSub = resolveEffectiveSubscription(
      targetStore.subscription,
      effectiveNowMs,
      targetStore.createdAt
    );

    const storeProducts = products.filter((p) => p.storeId === data.storeId);
    const existingProduct = data.id ? products.find((p) => p.id === data.id) : undefined;
    const targetIsPublished =
      data.isPublished !== undefined
        ? data.isPublished
        : (existingProduct?.isPublished ?? true);
    const isAddingNewPublished = !data.id && targetIsPublished;
    const isPublishingDraft = Boolean(existingProduct && !existingProduct.isPublished && targetIsPublished);

    if (isAddingNewPublished || isPublishingDraft) {
      const currentPublished = storeProducts.filter((p) => p.isPublished).length;
      if (currentPublished >= effectiveSub.maxProducts) {
        const prefix = effectiveSub.isExpired
          ? `Essai ou abonnement expiré : capacité ramenée au forfait Gratuit (${effectiveSub.maxProducts} produits publiés max).`
          : `Limite atteinte ! Votre forfait "${effectiveSub.plan.toUpperCase()}" autorise au maximum ${effectiveSub.maxProducts} produits publiés.`;
        const suffix = isPilotPaymentsDisabled
          ? 'Les abonnements payants sont désactivés pendant la phase pilote gratuite : enregistrez cet article en brouillon ou contactez l’administrateur MINISTORE.'
          : `Passez au forfait Starter (${SUBSCRIPTION_PLANS.starter.maxProducts} produits) ou Business pour publier plus d'articles.`;
        throw new Error(`${prefix} ${suffix}`);
      }
    }

    if (data.images && data.images.length > effectiveSub.maxImagesPerProduct) {
      throw new Error(
        `Votre forfait actuel (${effectiveSub.plan.toUpperCase()}) autorise au maximum ${effectiveSub.maxImagesPerProduct} photo(s) par produit.`
      );
    }

    const previousProductsSnapshot = products;
    const p = miniStoreEngine.saveProduct(
      data,
      targetStore,
      existingProduct,
      storeProducts,
      effectiveNowMs
    );
    setProducts((prev) => {
      const idx = prev.findIndex((item) => item.id === p.id);
      if (idx === -1) return [p, ...prev];
      const next = [...prev];
      next[idx] = p;
      return next;
    });

    if (isFirebaseConnected) {
      try {
        await saveProductToFirestore(p);
      } catch (err) {
        // Rollback local state & localStorage cache on Firestore rejection
        setProducts(previousProductsSnapshot);
        if (existingProduct) {
          try {
            miniStoreEngine.saveProduct(
              existingProduct,
              targetStore,
              existingProduct,
              previousProductsSnapshot.filter((item) => item.storeId === data.storeId),
              effectiveNowMs
            );
          } catch {
            // ignore cache restore error
          }
        } else {
          try {
            miniStoreEngine.deleteProduct(p.id);
          } catch {
            // ignore cache cleanup error
          }
        }
        console.warn('Erreur sauvegarde produit Firestore (rollback appliqué):', err);
        const msg = 'Échec de l’enregistrement du produit sur Firestore. Vérifiez les photos (https://), votre forfait et votre connexion.';
        showToast(msg);
        throw new Error(msg);
      }
    }
    showToast('Produit enregistré avec succès !');
    return p;
  };

  const deleteProduct = async (id: string): Promise<void> => {
    const prod = products.find((p) => p.id === id);
    const targetStore = prod ? stores.find((s) => s.id === prod.storeId) : undefined;
    if (firebaseUser && !isAdmin && targetStore && targetStore.ownerId !== firebaseUser.uid) {
      showToast('Action non autorisée sur ce produit.');
      return;
    }

    const previousProductsSnapshot = products;
    miniStoreEngine.deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));

    if (isFirebaseConnected && prod) {
      try {
        await deleteProductFromFirestore(prod.storeId, id);
      } catch (err) {
        setProducts(previousProductsSnapshot);
        if (targetStore) {
          try {
            miniStoreEngine.saveProduct(
              prod,
              targetStore,
              prod,
              previousProductsSnapshot.filter((item) => item.storeId === prod.storeId),
              Date.now() + serverNowOffsetMs
            );
          } catch {
            // ignore cache restore error
          }
        }
        console.warn('Erreur suppression produit Firestore (rollback appliqué):', err);
        const msg = 'Impossible de supprimer ce produit sur Firestore. Réessayez.';
        showToast(msg);
        throw new Error(msg);
      }
    }
    showToast('Produit supprimé.');
  };

  const createOrder = async (data: CreateOrderInput): Promise<Order> => {
    const store = stores.find((s) => s.id === data.storeId);
    let verifiedOrder: Order | undefined;
    let serverPersisted = false;

    if (isFirebaseConnected) {
      const idToken = firebaseUser ? await firebaseUser.getIdToken() : '';
      const verifyResp = await fetch('/api/orders/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          storeId: data.storeId,
          customerInfo: data.customerInfo,
          items: data.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity
          })),
          deliveryMode: data.deliveryMode,
          deliveryZoneId: data.deliveryZoneId,
          ...(data.promoCode ? { promoCode: data.promoCode } : {}),
          source: data.source,
          clientRequestId: data.clientRequestId
        })
      });

      if (!verifyResp.ok) {
        const errData = (await verifyResp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Validation serveur de la commande refusée.');
      }

      const payload = (await verifyResp.json()) as {
        order: Order;
        persisted?: boolean;
      };
      verifiedOrder = payload.order;
      serverPersisted = Boolean(payload.persisted);
      if (!serverPersisted) {
        throw new Error('La commande n’a pas pu être enregistrée de manière atomique côté serveur.');
      }
    }

    const ord = miniStoreEngine.createOrder(
      {
        ...data,
        customerId: firebaseUser ? firebaseUser.uid : undefined
      },
      products,
      store,
      verifiedOrder
    );

    if (firebaseUser?.uid) {
      syncCustomerOrdersForStore(ord.storeId);
    }

    setOrders((prev) => {
      if (prev.some((o) => o.id === ord.id)) return prev;
      return [ord, ...prev];
    });
    if (!isFirebaseConnected && ord.storeId === activeMerchantStoreId && ord.status === 'pending') {
      triggerNewOrderAlert(ord, store?.name || 'Votre boutique');
    }
    clearCart();
    return ord;
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, reason?: string): Promise<Order> => {
    const existingOrder = orders.find((o) => o.id === orderId);
    const targetStore = existingOrder ? stores.find((s) => s.id === existingOrder.storeId) : undefined;

    if (firebaseUser && !isAdmin && (!targetStore || targetStore.ownerId !== firebaseUser.uid)) {
      throw new Error('Action non autorisée sur cette commande.');
    }

    const storeProds = existingOrder ? products.filter((p) => p.storeId === existingOrder.storeId) : products;

    if (isFirebaseConnected) {
      if (!existingOrder) {
        throw new Error('Commande introuvable pour la mise à jour.');
      }
      if (!firebaseUser) {
        throw new Error('Authentification Firebase requise pour modifier le statut d’une commande.');
      }

      const idToken = await firebaseUser.getIdToken();
      const resp = await fetch('/api/orders/transition', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          storeId: existingOrder.storeId,
          orderId,
          status,
          rejectionReason: reason
        })
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Transition de statut refusée par le serveur.');
      }

      const payload = (await resp.json()) as { order: Order };
      const syncedOrder = payload.order;

      try {
        miniStoreEngine.updateOrderStatus(orderId, status, reason, {
          order: existingOrder,
          products: storeProds,
          store: targetStore
        });
      } catch {
        // Le cache local peut ne pas contenir l'intégralité des variantes distantes
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? syncedOrder : o)));
      showToast(`Statut de la commande : ${status.toUpperCase()}`);
      return syncedOrder;
    }

    const ord = miniStoreEngine.updateOrderStatus(orderId, status, reason, {
      order: existingOrder,
      products: storeProds,
      store: targetStore
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? ord : o)));
    showToast(`Statut de la commande : ${status.toUpperCase()}`);
    return ord;
  };

  const submitPaymentProof = async (
    data: Parameters<typeof miniStoreEngine.submitSubscriptionPayment>[0]
  ): Promise<SubscriptionPayment> => {
    if (isPilotPaymentsDisabled) {
      throw new Error(PILOT_PAYMENTS_DISABLED_MESSAGE);
    }
    const targetStore = stores.find((s) => s.id === data.storeId);
    if (!targetStore) {
      throw new Error('Boutique introuvable');
    }
    if (firebaseUser && !isAdmin && targetStore.ownerId !== firebaseUser.uid) {
      throw new Error('Action non autorisée sur cette boutique.');
    }

    const canonicalAmount = getPlanAmountXOF(data.plan, data.period);
    const validatedLocal = validatePaymentSubmissionPayload(
      {
        ...data,
        amountXOF: canonicalAmount
      },
      payments
    );

    if (isFirebaseConnected) {
      if (!firebaseUser) {
        throw new Error('Authentification Firebase requise pour soumettre une preuve de paiement.');
      }

      const idToken = await firebaseUser.getIdToken();
      const verifyResp = await fetch('/api/payments/verify-submission', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          storeId: data.storeId,
          plan: validatedLocal.plan,
          period: validatedLocal.period,
          amountXOF: validatedLocal.amountXOF,
          provider: validatedLocal.provider,
          senderPhoneNumber: validatedLocal.senderPhoneNumber,
          transactionReference: validatedLocal.normalizedReference,
          screenshotProofUrl: data.screenshotProofUrl
        })
      });

      if (!verifyResp.ok) {
        const errData = (await verifyResp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Preuve de paiement refusée par le serveur.');
      }

      const payload = (await verifyResp.json()) as {
        persisted?: boolean;
        payment?: SubscriptionPayment;
      };
      if (!payload.persisted || !payload.payment) {
        throw new Error('La preuve de paiement n’a pas été enregistrée côté serveur.');
      }

      const serverPayment = payload.payment;
      setPayments((prev) => (prev.some((p) => p.id === serverPayment.id) ? prev : [serverPayment, ...prev]));
      setRawStores((prev) =>
        prev.map((s) =>
          s.id === data.storeId
            ? {
                ...s,
                subscription: { ...s.subscription, status: 'pending_verification' }
              }
            : s
        )
      );
      showToast('Preuve de paiement soumise ! En attente de validation admin.');
      return serverPayment;
    }

    const p = miniStoreEngine.submitSubscriptionPayment(
      {
        ...data,
        merchantId: firebaseUser?.uid || data.merchantId,
        amountXOF: validatedLocal.amountXOF,
        senderPhoneNumber: validatedLocal.senderPhoneNumber,
        transactionReference: validatedLocal.normalizedReference
      },
      targetStore
    );

    setPayments((prev) => [p, ...prev]);
    showToast('Preuve de paiement soumise ! En attente de validation admin.');
    return p;
  };

  const approvePayment = async (paymentId: string) => {
    if (!isAdmin || !firebaseUser?.uid) {
      showToast('Action réservée au Super-Admin authentifié.');
      return;
    }
    if (isPilotPaymentsDisabled) {
      showToast(PILOT_PAYMENTS_DISABLED_MESSAGE);
      return;
    }
    const payment = payments.find((p) => p.id === paymentId);
    if (!payment) {
      showToast('Paiement introuvable.');
      return;
    }
    if (payment.status !== 'submitted') {
      showToast(`Ce paiement est déjà ${payment.status}.`);
      return;
    }

    const targetStore = rawStores.find((s) => s.id === payment.storeId);
    const adminId = firebaseUser.uid;
    let serverNowMs = Date.now() + serverNowOffsetMs;

    if (isFirebaseConnected && firebaseUser) {
      try {
        const idToken = await firebaseUser.getIdToken();
        const verifyResp = await fetch('/api/payments/verify-admin-action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({
            paymentId,
            action: 'approve'
          })
        });
        if (!verifyResp.ok) {
          const errData = (await verifyResp.json().catch(() => ({}))) as { error?: string };
          showToast(errData.error || 'Validation bloquée par le serveur.');
          return;
        }
        const verifyPayload = (await verifyResp.json().catch(() => ({}))) as {
          serverNowIso?: string;
          nextSubscription?: StoreSubscription;
        };
        const parsedServerMs = verifyPayload.serverNowIso ? Date.parse(verifyPayload.serverNowIso) : NaN;
        if (Number.isFinite(parsedServerMs)) {
          serverNowMs = parsedServerMs;
        }
        const nowIso = verifyPayload.serverNowIso || new Date(serverNowMs).toISOString();
        setPayments((prev) =>
          prev.map((p) =>
            p.id === paymentId
              ? { ...p, status: 'approved', reviewedByAdminId: adminId, reviewedAt: nowIso }
              : p
          )
        );
        if (verifyPayload.nextSubscription) {
          setRawStores((prev) =>
            prev.map((s) =>
              s.id === payment.storeId
                ? { ...s, subscription: verifyPayload.nextSubscription!, updatedAt: nowIso }
                : s
            )
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur de vérification serveur.');
        return;
      }
    }

    try {
      miniStoreEngine.approvePayment(paymentId, adminId, payment, targetStore, serverNowMs);
    } catch {
      // Cache local éventuel déjà synchronisé via listeners Firestore
    }
    showToast('Paiement approuvé ! Abonnement commerçant activé.');
  };

  const rejectPayment = async (paymentId: string, reason: string) => {
    if (!isAdmin || !firebaseUser?.uid) {
      showToast('Action réservée au Super-Admin authentifié.');
      return;
    }
    if (isPilotPaymentsDisabled) {
      showToast(PILOT_PAYMENTS_DISABLED_MESSAGE);
      return;
    }
    const payment = payments.find((p) => p.id === paymentId);
    if (!payment) {
      showToast('Paiement introuvable.');
      return;
    }
    if (payment.status !== 'submitted') {
      showToast(`Ce paiement est déjà ${payment.status}.`);
      return;
    }

    const targetStore = rawStores.find((s) => s.id === payment.storeId);
    const adminId = firebaseUser.uid;
    let serverNowMs = Date.now() + serverNowOffsetMs;

    if (isFirebaseConnected && firebaseUser) {
      try {
        const idToken = await firebaseUser.getIdToken();
        const verifyResp = await fetch('/api/payments/verify-admin-action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({
            paymentId,
            action: 'reject',
            rejectionReason: reason
          })
        });
        if (!verifyResp.ok) {
          const errData = (await verifyResp.json().catch(() => ({}))) as { error?: string };
          showToast(errData.error || 'Rejet bloqué par le serveur.');
          return;
        }
        const verifyPayload = (await verifyResp.json().catch(() => ({}))) as {
          serverNowIso?: string;
          rejectionReason?: string;
          nextSubscription?: StoreSubscription;
        };
        const parsedServerMs = verifyPayload.serverNowIso ? Date.parse(verifyPayload.serverNowIso) : NaN;
        if (Number.isFinite(parsedServerMs)) {
          serverNowMs = parsedServerMs;
        }
        const nowIso = verifyPayload.serverNowIso || new Date(serverNowMs).toISOString();
        setPayments((prev) =>
          prev.map((p) =>
            p.id === paymentId
              ? {
                  ...p,
                  status: 'rejected',
                  rejectionReason: verifyPayload.rejectionReason || reason,
                  reviewedByAdminId: adminId,
                  reviewedAt: nowIso
                }
              : p
          )
        );
        if (verifyPayload.nextSubscription) {
          setRawStores((prev) =>
            prev.map((s) =>
              s.id === payment.storeId && s.subscription?.status === 'pending_verification'
                ? { ...s, subscription: verifyPayload.nextSubscription!, updatedAt: nowIso }
                : s
            )
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur de vérification serveur.');
        return;
      }
    }

    try {
      miniStoreEngine.rejectPayment(paymentId, adminId, reason, payment, targetStore, serverNowMs);
    } catch {
      // Cache local éventuel déjà synchronisé via listeners Firestore
    }
    showToast('Paiement refusé.');
  };

  const togglePilot = (storeId: string, enable: boolean) => {
    if (!isAdmin) {
      showToast('Action réservée au Super-Admin.');
      return;
    }

    const targetStore = rawStores.find((s) => s.id === storeId);
    if (!targetStore) {
      showToast('Boutique introuvable.');
      return;
    }

    const nextSubscription: StoreSubscription = enable
      ? buildPilotTrialSubscription()
      : buildFreeSubscription(false);

    const updatedLocal = miniStoreEngine.toggleStoreTrialPilot(storeId, enable, targetStore);
    const nowIso = new Date().toISOString();

    setRawStores((prev) =>
      prev.map((s) =>
        s.id === storeId
          ? {
              ...s,
              subscription: updatedLocal?.subscription || nextSubscription,
              updatedAt: nowIso
            }
          : s
      )
    );

    if (isFirebaseConnected) {
      updateStoreSubscriptionInFirestore(storeId, nextSubscription).catch((err) => {
        console.warn('Erreur sync pilote Firestore:', err);
        showToast('Erreur de synchronisation du mode pilote vers Firestore.');
      });
    }
    showToast(enable ? 'Pilote gratuit 30 jours activé pour la boutique' : 'Pilote désactivé');
  };

  const toggleStoreActive = async (storeId: string, isActive: boolean) => {
    const targetStore = rawStores.find((s) => s.id === storeId);
    if (!targetStore) {
      showToast('Boutique introuvable.');
      return;
    }
    const canToggle = Boolean(isAdmin || (firebaseUser && targetStore.ownerId === firebaseUser.uid));
    if (!canToggle) {
      showToast('Action non autorisée.');
      return;
    }

    miniStoreEngine.toggleStoreActive(storeId, isActive, targetStore);
    const nowIso = new Date().toISOString();
    setRawStores((prev) =>
      prev.map((s) => (s.id === storeId ? { ...s, isActive, updatedAt: nowIso } : s))
    );

    if (isFirebaseConnected) {
      try {
        await toggleStoreActiveInFirestore(storeId, isActive);
      } catch (err) {
        console.warn('Erreur mise à jour statut boutique Firestore:', err);
        showToast('Erreur de synchronisation du statut boutique.');
        return;
      }
    }
    showToast(isActive ? 'Boutique réactivée et visible en ligne.' : 'Boutique mise en pause (hors ligne).');
  };

  const addReview = async (data: Parameters<typeof miniStoreEngine.addReview>[0]): Promise<Review> => {
    if (isFirebaseConnected) {
      if (!firebaseUser) {
        throw new Error('Connectez-vous avec votre compte client pour publier un avis vérifié.');
      }
      const targetOrder = orders.find((o) => o.id === data.orderId && o.storeId === data.storeId);
      if (targetOrder) {
        if (targetOrder.status !== 'delivered' && targetOrder.status !== 'picked_up') {
          throw new Error('Seule une commande livrée ou récupérée peut recevoir un avis.');
        }
        if (targetOrder.customerId !== firebaseUser.uid && !isAdmin) {
          throw new Error('Seul l’acheteur authentifié de cette commande peut laisser un avis.');
        }
      }

      const reviewPayload: Review = {
        ...data,
        id: data.orderId,
        isPublished: true,
        createdAt: new Date().toISOString()
      };
      await addReviewToFirestore(reviewPayload);

      try {
        miniStoreEngine.addReview(data, reviewPayload);
      } catch {
        // Ignorer si déjà présent dans le cache local
      }
      setReviews((prev) => (prev.some((r) => r.id === reviewPayload.id) ? prev : [reviewPayload, ...prev]));
      showToast('Merci ! Votre avis vérifié a été publié sur la boutique.');
      return reviewPayload;
    }

    const r = miniStoreEngine.addReview(data);
    setReviews((prev) => [r, ...prev]);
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
        hasMoreStores,
        isLoadingStores,
        isLoadingMoreStores,
        isStoreProductsLoading,
        loadMoreStores,
        syncCustomerOrdersForStore,
        serverNowOffsetMs,
        subscriptionPaymentsEnabled,
        isPilotPaymentsDisabled,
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
        wishlistItems,
        isWishlistOpen,
        setIsWishlistOpen,
        toggleWishlist,
        toastMessage,
        showToast,
        latestNewOrderAlert,
        orderAlertPrefs,
        browserNotificationPermission,
        setOrderSoundEnabled,
        toggleBrowserOrderAlerts: async () => {
          if (orderAlertPrefs.browserEnabled) {
            const next = { ...orderAlertPrefs, browserEnabled: false };
            setOrderAlertPrefs(next);
            saveOrderAlertPreferences(next);
            showToast('Notifications navigateur désactivées.');
            return;
          }
          const permission = await requestBrowserNotificationPermission();
          setBrowserNotificationPermission(permission);
          if (permission === 'granted') {
            const next = { ...orderAlertPrefs, browserEnabled: true };
            setOrderAlertPrefs(next);
            saveOrderAlertPreferences(next);
            showToast('Notifications temps réel activées sur cet appareil.');
          } else if (permission === 'unsupported') {
            showToast('Votre navigateur ne prend pas en charge les notifications push locales.');
          } else {
            showToast('Autorisez les notifications dans les réglages du navigateur pour recevoir les alertes.');
          }
        },
        dismissNewOrderAlert,
        testOrderAlert: () => {
          const store = activeMerchantStore;
          const nowIso = new Date().toISOString();
          const mockOrder: Order = {
            id: 'alert_test_preview',
            orderCode: 'TEST-01',
            storeId: store?.id || 'demo',
            customerInfo: {
              fullName: 'Afi Mensah (démo)',
              phone: '+22890000000',
              city: store?.city || 'Lomé',
              neighborhood: store?.neighborhood || 'Tokoin'
            },
            deliveryMode: 'delivery',
            totalXOF: 15000,
            subtotalXOF: 14000,
            deliveryFeeXOF: 1000,
            status: 'pending',
            stockReserved: false,
            source: 'web_internal',
            items: [
              {
                productId: 'demo',
                title: 'Article de démonstration',
                quantity: 1,
                unitPriceXOF: 14000,
                totalPriceXOF: 14000
              }
            ],
            createdAt: nowIso,
            updatedAt: nowIso
          };
          triggerNewOrderAlert(mockOrder, store?.name || 'Votre boutique', true);
        },
        saveStore,
        saveProduct,
        deleteProduct,
        createOrder,
        updateOrderStatus,
        submitPaymentProof,
        approvePayment,
        rejectPayment,
        togglePilot,
        toggleStoreActive,
        addReview,
        marketSector,
        setMarketSector,
        marketSearchQuery,
        setMarketSearchQuery,
        marketCity,
        setMarketCity,
        marketSearchMode,
        setMarketSearchMode,
        marketVerifiedOnly,
        setMarketVerifiedOnly,
        isCategoryMenuOpen,
        setIsCategoryMenuOpen,
        resetMarketFilters,
        connectionStatus,
        isCheckingConnection,
        ordersLastSyncedAtByStore,
        ordersUsingCacheByStore,
        checkConnectionNow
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
