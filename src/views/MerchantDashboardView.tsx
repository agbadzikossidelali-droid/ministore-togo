import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  Clock,
  Copy,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  HelpCircle,
  Lock,
  Package,
  Plus,
  Power,
  Printer,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  Star,
  Store as StoreIcon,
  Tag,
  Trash2,
  Truck,
  Upload,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Zap
} from 'lucide-react';
import { AuthorizedReceiptImage } from '../components/AuthorizedReceiptImage';
import { LearnMinistoreSection, type TutorialOpenRequest } from '../components/LearnMinistoreSection';
import { MerchantAnalyticsPanel } from '../components/MerchantAnalyticsPanel';
import { MerchantFaq } from '../components/MerchantFaq';
import { MerchantSeoDiagnostic } from '../components/MerchantSeoDiagnostic';
import { OrderReceiptModal } from '../components/OrderReceiptModal';
import { QRModal } from '../components/QRModal';
import { QuickStartGuide } from '../components/QuickStartGuide';
import {
  DAY_SHORT_LABELS,
  DEFAULT_BUSINESS_HOURS,
  normalizePromoCode,
  PROMO_CODE_REGEX
} from '../lib/businessHours';
import { formatLastSyncTime } from '../lib/offlineOrdersCache';
import type { MerchantFaqActionId, MerchantFaqCategory } from '../config/merchantFaq';
import type { TutorialActionId, TutorialId } from '../config/merchantTutorials';
import type { QuickStartActionId } from '../config/quickStartSteps';
import type { SeoDiagnosticActionId } from '../config/seoDiagnostic';
import { MerchantDashboardSkeleton } from '../components/PageSkeleton';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  MINISTORE_PAYMENT_CONFIG,
  PILOT_PAYMENTS_DISABLED_MESSAGE
} from '../config/paymentConfig';
import { getPlanAmountXOF, SUBSCRIPTION_PLANS } from '../config/pricingPlans';
import { resolveEffectiveSubscription } from '../lib/subscriptionUtils';
import {
  isUrlLikeStoreSlug,
  sanitizeStoreSlug,
  sanitizeStoreSocialLinks,
  slugifyStoreName
} from '../lib/storePayload';
import { isValidPublicImageUrl } from '../lib/urlValidation';
import {
  uploadPrivateReceiptToCloudinary,
  uploadPublicImageToCloudinary
} from '../lib/storageUpload';
import {
  DEFAULT_PRODUCT_IMAGE_URL,
  DEFAULT_STORE_BANNER_URL,
  formatXOF,
  LOME_NEIGHBORHOODS,
  MINISTORE_LOGO_URL,
  SECTORS_LIST,
  TOGO_CITIES,
  validateTogolesePhone
} from '../lib/togoData';
import {
  DeliveryZone,
  Order,
  OrderStatus,
  PaymentProvider,
  Product,
  ProductImage,
  ProductOption,
  ProductVariant,
  StoreBusinessHours,
  StorePromoCode,
  StoreSector,
  StoreSocialLinks
} from '../types';

type MerchantDashboardTab = 'overview' | 'products' | 'orders' | 'subscription' | 'settings' | 'faq';

interface MerchantDashboardViewProps {
  initialTab?: MerchantDashboardTab;
}

export const MerchantDashboardView: React.FC<MerchantDashboardViewProps> = ({ initialTab = 'overview' }) => {
  const {
    currentUser,
    firebaseUser,
    isAdmin,
    authLoading,
    authProfileError,
    retryProfileSync,
    logout,
    openAuthModal
  } = useAuth();
  const {
    activeMerchantStore,
    stores,
    isLoadingStores,
    setActiveMerchantStoreId,
    serverNowOffsetMs,
    subscriptionPaymentsEnabled,
    isPilotPaymentsDisabled,
    products,
    orders,
    payments,
    saveStore,
    toggleStoreActive,
    saveProduct,
    deleteProduct,
    updateOrderStatus,
    submitPaymentProof,
    navigateTo,
    showToast,
    orderAlertPrefs,
    browserNotificationPermission,
    setOrderSoundEnabled,
    toggleBrowserOrderAlerts,
    testOrderAlert,
    connectionStatus,
    isCheckingConnection,
    ordersLastSyncedAtByStore,
    ordersUsingCacheByStore,
    checkConnectionNow
  } = useStore();

  const [activeTab, setActiveTab] = useState<MerchantDashboardTab>(initialTab);
  const [faqInitialCategory, setFaqInitialCategory] = useState<MerchantFaqCategory>('all');
  const [pendingScrollAnchor, setPendingScrollAnchor] = useState<string | null>(null);
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (!pendingScrollAnchor || activeTab !== 'settings') return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(pendingScrollAnchor);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingScrollAnchor(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pendingScrollAnchor, activeTab]);

  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [tutorialLaunchRequest, setTutorialLaunchRequest] = useState<TutorialOpenRequest | null>(null);
  const handleOpenTutorialVideo = (id: TutorialId, openLinkEditor = false) => {
    setTutorialLaunchRequest({ id, openLinkEditor, nonce: Date.now() });
  };
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMoovNumber, setCopiedMoovNumber] = useState(false);
  const [copiedYasNumber, setCopiedYasNumber] = useState(false);

  const handleCopyPaymentNumber = (phoneToCopy: string, operator: 'moov' | 'yas') => {
    navigator.clipboard?.writeText(phoneToCopy);
    if (operator === 'moov') {
      setCopiedMoovNumber(true);
      setTimeout(() => setCopiedMoovNumber(false), 3000);
    } else {
      setCopiedYasNumber(true);
      setTimeout(() => setCopiedYasNumber(false), 3000);
    }
    showToast(`Numéro ${phoneToCopy} copié dans le presse-papier !`);
  };

  // New Store / Onboarding state
  const [isNewStoreModalOpen, setIsNewStoreModalOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreSlug, setNewStoreSlug] = useState('');
  const [newStoreSlugEdited, setNewStoreSlugEdited] = useState(false);
  const [creatingStore, setCreatingStore] = useState(false);
  const [newStoreSector, setNewStoreSector] = useState<StoreSector>('vetements');
  const [newStoreCity, setNewStoreCity] = useState('Lomé');
  const [newStoreNeighborhood, setNewStoreNeighborhood] = useState<string>(LOME_NEIGHBORHOODS[0]);
  const [newStoreWhatsapp, setNewStoreWhatsapp] = useState('+228 ');
  const [newStoreError, setNewStoreError] = useState<string | null>(null);

  // Modal: Add / Edit / Delete Product
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState<number>(0);
  const [prodComparePrice, setProdComparePrice] = useState<number>(0);
  const [prodStock, setProdStock] = useState<number>(10);
  const [prodImages, setProdImages] = useState<ProductImage[]>([]);
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [prodIsPublished, setProdIsPublished] = useState(true);
  const [prodHasVariants, setProdHasVariants] = useState(false);
  const [prodOptionName, setProdOptionName] = useState('Taille');
  const [prodOptionValues, setProdOptionValues] = useState('S, M, L, XL');
  const [productError, setProductError] = useState<string | null>(null);
  const [uploadingProductImg, setUploadingProductImg] = useState(false);

  // Orders Tab state & custom modals (replaces native prompt/confirm)
  const [orderFilter, setOrderFilter] = useState<OrderStatus | 'all'>('all');
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Subscription Payment Form
  const [subPlan, setSubPlan] = useState<'starter' | 'business'>('starter');
  const [subPeriod, setSubPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [subProvider, setSubProvider] = useState<PaymentProvider>('moov_flooz');
  const [subSenderPhone, setSubSenderPhone] = useState(currentUser?.phoneNumber || '+228 ');
  const [subRef, setSubRef] = useState('');
  const [subProofUrl, setSubProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [paymentSubmitError, setPaymentSubmitError] = useState<string | null>(null);

  // Controlled Settings state
  const [settingName, setSettingName] = useState('');
  const [settingDesc, setSettingDesc] = useState('');
  const [settingSector, setSettingSector] = useState<StoreSector>('vetements');
  const [settingCity, setSettingCity] = useState('Lomé');
  const [settingNeighborhood, setSettingNeighborhood] = useState('');
  const [settingAddressDetails, setSettingAddressDetails] = useState('');
  const [settingLogoUrl, setSettingLogoUrl] = useState('');
  const [settingBannerUrl, setSettingBannerUrl] = useState('');
  const [settingWhatsapp, setSettingWhatsapp] = useState('');
  const [settingCall, setSettingCall] = useState('');
  const [settingFlooz, setSettingFlooz] = useState('');
  const [settingMixx, setSettingMixx] = useState('');
  const [settingFacebook, setSettingFacebook] = useState('');
  const [settingInstagram, setSettingInstagram] = useState('');
  const [settingTiktok, setSettingTiktok] = useState('');
  const [settingPickupEnabled, setSettingPickupEnabled] = useState(true);
  const [settingPickupAddress, setSettingPickupAddress] = useState('');
  const [settingHomeDeliveryEnabled, setSettingHomeDeliveryEnabled] = useState(true);
  const [settingZones, setSettingZones] = useState<DeliveryZone[]>([]);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneFee, setNewZoneFee] = useState<number>(1000);
  const [newZoneTime, setNewZoneTime] = useState('2h à 4h');
  const [settingBusinessHours, setSettingBusinessHours] = useState<StoreBusinessHours>(DEFAULT_BUSINESS_HOURS);
  const [settingFreeDeliveryThreshold, setSettingFreeDeliveryThreshold] = useState<number>(0);
  const [settingPromoCodes, setSettingPromoCodes] = useState<StorePromoCode[]>([]);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoType, setNewPromoType] = useState<'percent' | 'fixed'>('percent');
  const [newPromoValue, setNewPromoValue] = useState<number>(10);
  const [newPromoMinOrder, setNewPromoMinOrder] = useState<number>(0);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Strict multi-tenant store resolution: never fall back to stores[0] for non-admins!
  const activeUid = firebaseUser?.uid;
  const isAdminUser = isAdmin;
  const userStores = stores.filter((s) => (activeUid && s.ownerId === activeUid) || isAdminUser);
  const store = activeMerchantStore || userStores[0] || null;

  const [hasSharedStore, setHasSharedStore] = useState<boolean>(false);
  useEffect(() => {
    if (!store?.id || typeof localStorage === 'undefined') {
      setHasSharedStore(false);
      return;
    }
    try {
      setHasSharedStore(localStorage.getItem(`ministore_quickstart_shared_${store.id}`) === '1');
    } catch {
      setHasSharedStore(false);
    }
  }, [store?.id]);

  const updateSharedStoreFlag = (shared: boolean) => {
    setHasSharedStore(shared);
    if (!store?.id || typeof localStorage === 'undefined') return;
    try {
      if (shared) {
        localStorage.setItem(`ministore_quickstart_shared_${store.id}`, '1');
      } else {
        localStorage.removeItem(`ministore_quickstart_shared_${store.id}`);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  // Sync Settings form when active store changes
  useEffect(() => {
    if (!store) return;
    setSettingName(store.name || '');
    setSettingDesc(store.description || '');
    setSettingSector(store.sector || 'autres');
    setSettingCity(store.city || 'Lomé');
    setSettingNeighborhood(store.neighborhood || '');
    setSettingAddressDetails(store.addressDetails || '');
    setSettingLogoUrl(store.logoUrl || '');
    setSettingBannerUrl(store.bannerUrl || '');
    setSettingWhatsapp(store.whatsappNumber || '');
    setSettingCall(store.callNumber || '');
    setSettingFlooz(store.floozNumber || '');
    setSettingMixx(store.mixxNumber || '');
    setSettingFacebook(store.socialLinks?.facebook || '');
    setSettingInstagram(store.socialLinks?.instagram || '');
    setSettingTiktok(store.socialLinks?.tiktok || '');
    setSettingPickupEnabled(store.deliverySettings?.pickupEnabled !== false);
    setSettingPickupAddress(store.deliverySettings?.pickupAddress || '');
    setSettingHomeDeliveryEnabled(store.deliverySettings?.homeDeliveryEnabled !== false);
    setSettingZones(store.deliverySettings?.zones ? [...store.deliverySettings.zones] : []);
    setSettingBusinessHours(
      store.businessHours
        ? {
            enabled: Boolean(store.businessHours.enabled),
            openTime: store.businessHours.openTime || '08:30',
            closeTime: store.businessHours.closeTime || '19:00',
            days: store.businessHours.days?.length ? [...store.businessHours.days] : [1, 2, 3, 4, 5, 6]
          }
        : DEFAULT_BUSINESS_HOURS
    );
    setSettingFreeDeliveryThreshold(Number(store.freeDeliveryThresholdXOF || 0));
    setSettingPromoCodes(store.promoCodes ? [...store.promoCodes] : []);
    setSettingsError(null);
  }, [store?.id, store?.updatedAt]);

  // Sync sender phone when user profile loads
  useEffect(() => {
    if (currentUser?.phoneNumber && (!subSenderPhone.trim() || subSenderPhone.trim() === '+228')) {
      setSubSenderPhone(currentUser.phoneNumber);
    }
  }, [currentUser]);

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isPilotPaymentsDisabled) {
      showToast(PILOT_PAYMENTS_DISABLED_MESSAGE);
      return;
    }
    if (!firebaseUser || !store?.id) {
      showToast('Veuillez vous connecter avec votre compte pour déposer un justificatif privé.');
      return;
    }
    setUploadingProof(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const url = await uploadPrivateReceiptToCloudinary(file, {
        storeId: store.id,
        idToken,
        paymentsEnabled: subscriptionPaymentsEnabled
      });
      setSubProofUrl(url);
      showToast('✓ Reçu enregistré en stockage privé chiffré !');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors du téléversement du reçu');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleUploadProductImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    if (!firebaseUser || !store?.id) {
      showToast('Veuillez vous connecter pour téléverser une photo produit.');
      return;
    }
    const maxAllowed = resolveEffectiveSubscription(
      store.subscription,
      Date.now() + serverNowOffsetMs,
      store.createdAt
    ).maxImagesPerProduct;

    const remainingSlots = Math.max(0, maxAllowed - prodImages.length);
    if (remainingSlots <= 0) {
      setProductError(
        `Limite de ${maxAllowed} photo(s) par produit atteinte pour votre forfait actuel.`
      );
      return;
    }

    setProductError(null);
    setUploadingProductImg(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const uploaded: ProductImage[] = [];
      for (const file of files.slice(0, remainingSlots)) {
        const url = await uploadPublicImageToCloudinary(file, {
          storeId: store.id,
          kind: 'product',
          idToken,
          allowDataUrlFallback: false
        });
        uploaded.push({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          url,
          isMain: false
        });
      }
      setProdImages((prev) => {
        const merged = [...prev, ...uploaded].slice(0, maxAllowed);
        return merged.map((img, idx) => ({ ...img, isMain: idx === 0 }));
      });
      showToast(
        uploaded.length > 1
          ? `✓ ${uploaded.length} photos ajoutées au produit !`
          : '✓ Photo produit téléversée avec succès !'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors du téléversement de la photo');
    } finally {
      setUploadingProductImg(false);
    }
  };

  const handleAddProductImageUrl = () => {
    if (!store) return;
    const trimmed = newProdImageUrl.trim();
    if (!trimmed) return;
    if (!isValidPublicImageUrl(trimmed)) {
      setProductError('Veuillez saisir une URL d’image sécurisée valide (https://... ou /assets/...).');
      return;
    }
    const maxAllowed = resolveEffectiveSubscription(
      store.subscription,
      Date.now() + serverNowOffsetMs,
      store.createdAt
    ).maxImagesPerProduct;
    if (prodImages.length >= maxAllowed) {
      setProductError(
        `Limite de ${maxAllowed} photo(s) par produit atteinte pour votre forfait actuel.`
      );
      return;
    }
    setProductError(null);
    setProdImages((prev) => {
      const next = [
        ...prev,
        {
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          url: trimmed,
          isMain: prev.length === 0
        }
      ].slice(0, maxAllowed);
      return next.map((img, idx) => ({ ...img, isMain: idx === 0 }));
    });
    setNewProdImageUrl('');
  };

  const handleSetMainProductImage = (index: number) => {
    setProdImages((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const target = prev[index];
      const others = prev.filter((_, i) => i !== index);
      return [target, ...others].map((img, idx) => ({ ...img, isMain: idx === 0 }));
    });
  };

  const handleRemoveProductImage = (index: number) => {
    setProdImages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.map((img, idx) => ({ ...img, isMain: idx === 0 }));
    });
  };

  const handleUploadStoreAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'logo' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!firebaseUser || !store?.id) {
      showToast('Veuillez vous connecter pour téléverser une image.');
      return;
    }
    if (kind === 'logo') setUploadingLogo(true);
    else setUploadingBanner(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const url = await uploadPublicImageToCloudinary(file, {
        storeId: store.id,
        kind,
        idToken,
        allowDataUrlFallback: false
      });
      if (kind === 'logo') setSettingLogoUrl(url);
      else setSettingBannerUrl(url);
      showToast(kind === 'logo' ? '✓ Logo téléversé ! Enregistrez pour appliquer.' : '✓ Bannière téléversée ! Enregistrez pour appliquer.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors du téléversement');
    } finally {
      if (kind === 'logo') setUploadingLogo(false);
      else setUploadingBanner(false);
    }
  };

  const handleCreateStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewStoreError(null);
    if (!activeUid || !currentUser) {
      setNewStoreError('Veuillez d’abord vous connecter à votre compte vendeur synchronisé.');
      return;
    }
    if (newStoreName.trim().length < 2) {
      setNewStoreError('Le nom de la boutique doit comporter au moins 2 caractères.');
      return;
    }
    if (isUrlLikeStoreSlug(newStoreSlug)) {
      setNewStoreError('Ne collez pas un lien WhatsApp ou web complet : saisissez uniquement un nom court (ex : atelier-wax-lome).');
      return;
    }
    const cleanSlugCheck = sanitizeStoreSlug(newStoreSlug);
    if (cleanSlugCheck.length < 2) {
      setNewStoreError('L’identifiant URL doit comporter au moins 2 caractères (lettres, chiffres ou tirets).');
      return;
    }
    const waCheck = validateTogolesePhone(newStoreWhatsapp);
    if (!waCheck.isValid) {
      setNewStoreError('Numéro WhatsApp togolais invalide (8 chiffres attendus, ex: +228 90 12 34 56).');
      return;
    }
    if (!newStoreNeighborhood.trim()) {
      setNewStoreError('Veuillez préciser votre quartier ou secteur.');
      return;
    }

    setCreatingStore(true);
    try {
      const created = await saveStore({
        name: newStoreName.trim(),
        slug: cleanSlugCheck,
        sector: newStoreSector,
        city: newStoreCity,
        neighborhood: newStoreNeighborhood.trim(),
        whatsappNumber: waCheck.cleaned,
        ownerId: activeUid,
        ownerEmail: firebaseUser?.email || currentUser?.email || ''
      });

      setActiveMerchantStoreId(created.id);
      setIsNewStoreModalOpen(false);
      setNewStoreName('');
      setNewStoreSlug('');
      setNewStoreSlugEdited(false);
      setNewStoreError(null);
    } catch (err) {
      setNewStoreError(err instanceof Error ? err.message : 'Erreur lors de la création');
    } finally {
      setCreatingStore(false);
    }
  };

  // Loading state during Firebase auth / profile hydration
  if (authLoading) {
    return <MerchantDashboardSkeleton />;
  }

  // Require login if unauthenticated user lands on dashboard
  if (!activeUid) {
    return (
      <div className="max-w-lg mx-auto my-20 px-4 text-center space-y-4">
        <div className="w-14 h-14 bg-emerald-50 text-[#0F5132] rounded-2xl flex items-center justify-center mx-auto border border-emerald-200">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-stone-900">Connexion Commerçant Requise</h2>
        <p className="text-xs text-stone-600 leading-relaxed">
          Connectez-vous ou créez votre compte vendeur pour gérer votre boutique en ligne, vos produits et vos commandes.
        </p>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => openAuthModal('login', 'merchant')}
            className="px-4 py-2 bg-[#0F5132] text-white text-xs font-semibold rounded-xl hover:bg-[#0A3822] cursor-pointer"
          >
            Se connecter
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register', 'merchant')}
            className="px-4 py-2 border border-stone-300 text-stone-700 text-xs font-semibold rounded-xl hover:bg-[#F7F2E8] cursor-pointer"
          >
            Créer un compte
          </button>
        </div>
      </div>
    );
  }

  // Require synchronized Firestore user profile before entering dashboard
  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto my-20 px-4 text-center space-y-4">
        <div className="w-14 h-14 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-stone-900">Synchronisation du profil incomplète</h2>
        <p className="text-xs text-stone-600 leading-relaxed">
          {authProfileError ||
            'Votre session Firebase est active mais votre profil Firestore n’a pas encore pu être chargé. Réessayez avant de créer ou modifier votre boutique.'}
        </p>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              void retryProfileSync();
            }}
            className="px-4 py-2 bg-[#0F5132] text-white text-xs font-semibold rounded-xl hover:bg-[#0A3822] cursor-pointer"
          >
            Réessayer la synchronisation
          </button>
          <button
            type="button"
            onClick={() => {
              void logout();
            }}
            className="px-4 py-2 border border-stone-300 text-stone-700 text-xs font-semibold rounded-xl hover:bg-[#F7F2E8] cursor-pointer"
          >
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  // Wait for initial Firestore store snapshot before flashing onboarding form
  if (!store && isLoadingStores) {
    return <MerchantDashboardSkeleton />;
  }

  // Zero-store Merchant Onboarding UI (never leaks stores[0])
  if (!store) {
    return (
      <div className="min-h-screen bg-[#FCFBF7] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <QuickStartGuide
              store={null}
              storeProducts={[]}
              variant="onboarding"
              onOpenTutorial={handleOpenTutorialVideo}
              onAction={(actionId) => {
                if (actionId === 'focus_create_store') {
                  const input = document.getElementById('onboarding-store-name');
                  if (input instanceof HTMLInputElement) {
                    input.focus();
                    input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                }
              }}
            />
            <LearnMinistoreSection
              store={{
                id: 'onboarding-preview',
                name: newStoreName.trim() || 'Votre future boutique',
                slug: newStoreSlug.trim() || 'ma-boutique',
                whatsappNumber: newStoreWhatsapp.trim() || '+228 90 12 34 56',
                floozNumber: '',
                mixxNumber: ''
              }}
              maxProducts={10}
              maxImagesPerProduct={2}
              planLabel="FREE"
              isPilotPaymentsDisabled={isPilotPaymentsDisabled}
              modalOnly
              externalOpenRequest={tutorialLaunchRequest}
              onExternalRequestHandled={() => setTutorialLaunchRequest(null)}
              onAction={() => {
                const input = document.getElementById('onboarding-store-name');
                if (input instanceof HTMLInputElement) {
                  input.focus();
                  input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
            />
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3.5 pb-4 border-b border-stone-100">
            <img
              src={MINISTORE_LOGO_URL}
              alt="Logo MINISTORE Togo"
              className="w-12 h-12 rounded-2xl object-contain bg-[#FDF4DE] p-1.5 border border-stone-200 shrink-0"
            />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F5132] bg-emerald-50 px-2 py-0.5 rounded">
                Première étape
              </span>
              <h1 className="text-xl font-bold text-stone-900 mt-1">Créez votre première boutique</h1>
              <p className="text-xs text-stone-500">
                Démarrez gratuitement avec jusqu’à 10 produits et 0% de commission au Togo.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateStoreSubmit} className="space-y-4 text-xs">
            <div>
              <label htmlFor="onboarding-store-name" className="block text-[11px] font-semibold text-slate-700 mb-1">Nom de votre boutique *</label>
              <input
                id="onboarding-store-name"
                type="text"
                required
                value={newStoreName}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewStoreName(val);
                  if (!newStoreSlugEdited) {
                    setNewStoreSlug(slugifyStoreName(val));
                  }
                }}
                placeholder="Ex: Atelier Wax Lomé"
                className="w-full p-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-[#0F5132]/25 focus:border-[#0F5132] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Adresse web de votre boutique *</label>
              <div className="flex items-stretch border border-stone-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-[#0F5132]/25 focus-within:border-[#0F5132]">
                <span className="px-2.5 py-2.5 bg-stone-100 text-stone-500 font-mono text-[11px] border-r border-stone-200 select-none shrink-0">
                  /boutique/
                </span>
                <input
                  type="text"
                  required
                  value={newStoreSlug}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (isUrlLikeStoreSlug(raw)) {
                      setNewStoreError('Ne collez pas un lien WhatsApp ou web complet : saisissez uniquement un nom court (ex : atelier-wax-lome).');
                      return;
                    }
                    setNewStoreError(null);
                    setNewStoreSlugEdited(raw.trim().length > 0);
                    setNewStoreSlug(raw.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 60));
                  }}
                  placeholder="atelier-wax-lome"
                  className="flex-1 min-w-0 p-2.5 font-mono text-[11px] outline-none bg-white"
                />
              </div>
              <p className="text-[10px] text-stone-500 mt-1">
                Choisissez un nom court (lettres, chiffres, tirets). Ne collez pas de lien WhatsApp ou Facebook ici.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Secteur d’activité *</label>
                <select
                  value={newStoreSector}
                  onChange={(e) => setNewStoreSector(e.target.value as StoreSector)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                >
                  {SECTORS_LIST.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Ville *</label>
                <select
                  value={newStoreCity}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    setNewStoreCity(nextCity);
                    if (nextCity === 'Lomé') {
                      if (!LOME_NEIGHBORHOODS.includes(newStoreNeighborhood as any)) {
                        setNewStoreNeighborhood(LOME_NEIGHBORHOODS[0]);
                      }
                    } else if (LOME_NEIGHBORHOODS.includes(newStoreNeighborhood as any)) {
                      setNewStoreNeighborhood('Centre-ville');
                    }
                  }}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                >
                  {TOGO_CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {newStoreCity === 'Lomé' ? 'Quartier de Lomé *' : `Quartier / Secteur (${newStoreCity}) *`}
                </label>
                {newStoreCity === 'Lomé' ? (
                  <select
                    value={newStoreNeighborhood}
                    onChange={(e) => setNewStoreNeighborhood(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {LOME_NEIGHBORHOODS.map((q) => (
                      <option key={q} value={q}>{q}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={newStoreNeighborhood}
                    onChange={(e) => setNewStoreNeighborhood(e.target.value)}
                    placeholder={`Ex: Centre ${newStoreCity}`}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Numéro WhatsApp Togo *</label>
                <input
                  type="tel"
                  required
                  value={newStoreWhatsapp}
                  onChange={(e) => setNewStoreWhatsapp(e.target.value)}
                  placeholder="+228 90 12 34 56"
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            {newStoreError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 font-medium">
                {newStoreError}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingStore}
              className="w-full py-3 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {creatingStore ? 'Création de votre boutique…' : 'Lancer ma boutique sur MINISTORE Togo'}
            </button>
          </form>
          </div>
        </div>
      </div>
    );
  }

  const effectiveSub = resolveEffectiveSubscription(
    store.subscription,
    Date.now() + serverNowOffsetMs,
    store.createdAt
  );
  const storeProducts = products.filter((p) => p.storeId === store.id);
  const storeOrders = orders.filter((o) => o.storeId === store.id);
  const storePayments = payments.filter((p) => p.storeId === store.id);
  const publishedProductsCount = storeProducts.filter((p) => p.isPublished).length;
  const isLimitReached = publishedProductsCount >= effectiveSub.maxProducts;

  const filteredOrders = orderFilter === 'all'
    ? storeOrders
    : storeOrders.filter((o) => o.status === orderFilter);

  const pendingOrdersCount = storeOrders.filter((o) => o.status === 'pending').length;
  const hasPendingPayment =
    store.subscription.status === 'pending_verification' ||
    storePayments.some((p) => p.status === 'submitted');
  const latestRejectedPayment =
    !hasPendingPayment && storePayments[0]?.status === 'rejected' ? storePayments[0] : undefined;

  const handleCopyStoreLink = () => {
    const url = `${window.location.origin}/boutique/${store.slug}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    updateSharedStoreFlag(true);
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const handleOpenQrModal = () => {
    updateSharedStoreFlag(true);
    setIsQRModalOpen(true);
  };

  // CSV Export (Business Pro uniquement ; UTF-8 BOM + semicolon separator pour Excel)
  const handleExportOrdersCsv = () => {
    if (!effectiveSub.csvExportEnabled) {
      showToast(
        `L’export CSV des commandes est réservé au forfait ${SUBSCRIPTION_PLANS.business.name} (${formatXOF(SUBSCRIPTION_PLANS.business.monthlyPriceXOF)}/mois).`
      );
      setActiveTab('subscription');
      return;
    }
    if (storeOrders.length === 0) {
      showToast('Aucune commande à exporter pour le moment.');
      return;
    }
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '').replace(/\r?\n/g, ' ');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = [
      'Code',
      'Date',
      'Client',
      'Telephone',
      'Ville',
      'Quartier',
      'Adresse',
      'Mode',
      'Frais_Livraison_XOF',
      'Sous_Total_XOF',
      'Total_XOF',
      'Statut',
      'Source',
      'Articles'
    ];
    const rows = storeOrders.map((o) => {
      const itemsSummary = o.items
        .map((i) => `${i.quantity}x ${i.title}${i.variantLabel ? ` (${i.variantLabel})` : ''}`)
        .join(' | ');
      return [
        o.orderCode,
        new Date(o.createdAt).toLocaleString('fr-TG'),
        o.customerInfo.fullName,
        o.customerInfo.phone,
        o.customerInfo.city,
        o.customerInfo.neighborhood,
        o.customerInfo.deliveryAddress || '',
        o.deliveryMode === 'delivery' ? 'Livraison' : 'Retrait',
        o.deliveryFeeXOF,
        o.subtotalXOF,
        o.totalXOF,
        o.status,
        o.source,
        itemsSummary
      ]
        .map(escapeCell)
        .join(';');
    });

    const csvContent = '\uFEFF' + [headers.map(escapeCell).join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `commandes-${store.slug}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`✓ ${storeOrders.length} commande(s) exportée(s) en CSV.`);
  };

  // Open modal for new product
  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProdTitle('');
    setProdCategory('Vêtements');
    setProdDesc('');
    setProdPrice(5000);
    setProdComparePrice(0);
    setProdStock(10);
    setProdImages([
      {
        id: 'img_default',
        url: DEFAULT_PRODUCT_IMAGE_URL,
        isMain: true
      }
    ]);
    setNewProdImageUrl('');
    setProdIsPublished(true);
    setProdHasVariants(false);
    setProdOptionName('Taille');
    setProdOptionValues('S, M, L, XL');
    setProductError(null);
    setIsProductModalOpen(true);
  };

  // Open modal for editing product
  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setProdTitle(prod.title);
    setProdCategory(prod.category);
    setProdDesc(prod.description);
    setProdPrice(prod.priceXOF);
    setProdComparePrice(prod.compareAtPriceXOF || 0);
    setProdStock(prod.stockQuantity);
    const existingImages =
      prod.images && prod.images.length > 0
        ? prod.images
            .slice(0, effectiveSub.maxImagesPerProduct)
            .map((img, idx) => ({ ...img, isMain: idx === 0 }))
        : [];
    setProdImages(existingImages);
    setNewProdImageUrl('');
    setProdIsPublished(prod.isPublished);
    setProdHasVariants(prod.hasVariants);
    if (prod.options && prod.options.length > 0) {
      setProdOptionName(prod.options[0].name);
      setProdOptionValues(prod.options[0].values.join(', '));
    }
    setProductError(null);
    setIsProductModalOpen(true);
  };

  // Clone an existing product into a fresh draft modal for fast catalog entry
  const handleDuplicateProduct = (prod: Product) => {
    setEditingProduct(null);
    setProdTitle(`${prod.title} (copie)`.slice(0, 150));
    setProdCategory(prod.category);
    setProdDesc(prod.description);
    setProdPrice(prod.priceXOF);
    setProdComparePrice(prod.compareAtPriceXOF || 0);
    setProdStock(Math.max(1, prod.stockQuantity));
    const clonedImages =
      prod.images && prod.images.length > 0
        ? prod.images
            .slice(0, effectiveSub.maxImagesPerProduct)
            .map((img, idx) => ({ id: `img_clone_${Date.now()}_${idx}`, url: img.url, isMain: idx === 0 }))
        : [{ id: `img_clone_${Date.now()}`, url: DEFAULT_PRODUCT_IMAGE_URL, isMain: true }];
    setProdImages(clonedImages);
    setNewProdImageUrl('');
    setProdIsPublished(false);
    setProdHasVariants(prod.hasVariants);
    if (prod.options && prod.options.length > 0) {
      setProdOptionName(prod.options[0].name);
      setProdOptionValues(prod.options[0].values.join(', '));
    }
    setProductError(null);
    setIsProductModalOpen(true);
    showToast('Produit dupliqué en brouillon — ajustez puis enregistrez.');
  };

  // Save product handler (preserves existing variant IDs & reserved stock on edit)
  const handleSaveProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodTitle.trim() || prodPrice <= 0) {
      setProductError('Veuillez spécifier un nom d’article et un prix valide en FCFA.');
      return;
    }
    if (
      prodIsPublished &&
      (!editingProduct || !editingProduct.isPublished) &&
      publishedProductsCount >= effectiveSub.maxProducts
    ) {
      setProductError(
        `Limite atteinte (${effectiveSub.maxProducts} articles publiés max sur votre forfait actuel ${effectiveSub.plan.toUpperCase()}). Enregistrez en brouillon ou passez à une offre supérieure.`
      );
      return;
    }

    const boundedImages = (
      prodImages.length > 0
        ? prodImages.slice(0, effectiveSub.maxImagesPerProduct)
        : [
            {
              id: editingProduct?.images[0]?.id || 'img_1',
              url: DEFAULT_PRODUCT_IMAGE_URL,
              isMain: true
            }
          ]
    ).map((img, idx) => ({
      id: img.id || `img_${idx + 1}`,
      url: img.url.trim() || DEFAULT_PRODUCT_IMAGE_URL,
      isMain: idx === 0
    }));

    if (boundedImages.some((img) => !isValidPublicImageUrl(img.url))) {
      setProductError('Toutes les photos produit doivent utiliser une URL sécurisée https:// ou un téléversement Cloudinary.');
      return;
    }

    let options: ProductOption[] = [];
    let variants: ProductVariant[] = [];

    if (prodHasVariants && prodOptionValues.trim()) {
      const optName = prodOptionName.trim() || 'Option';
      const valuesArray = prodOptionValues.split(',').map((v) => v.trim()).filter(Boolean);
      options = [{ name: optName, values: valuesArray }];
      const perVariantStock = Math.max(1, Math.floor(prodStock / (valuesArray.length || 1)));

      variants = valuesArray.map((val, idx) => {
        const existingVar = editingProduct?.variants?.find(
          (v) => v.combination[optName]?.toLowerCase() === val.toLowerCase() || Object.values(v.combination)[0]?.toLowerCase() === val.toLowerCase()
        );
        return {
          id: existingVar?.id || `var_${idx}_${val.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          combination: { [optName]: val },
          stockQuantity: existingVar ? existingVar.stockQuantity : perVariantStock,
          reservedQuantity: existingVar ? existingVar.reservedQuantity : 0,
          priceXOF: prodPrice
        };
      });
    }

    try {
      await saveProduct({
        id: editingProduct?.id,
        storeId: store.id,
        title: prodTitle.trim().slice(0, 150),
        description: prodDesc.trim().slice(0, 3000),
        category: prodCategory.trim().slice(0, 80) || 'Général',
        priceXOF: prodPrice,
        compareAtPriceXOF: prodComparePrice > prodPrice ? prodComparePrice : undefined,
        images: boundedImages,
        hasVariants: prodHasVariants && variants.length > 0,
        options,
        variants,
        stockQuantity: prodStock,
        reservedQuantity: editingProduct?.reservedQuantity || 0,
        lowStockThreshold: editingProduct?.lowStockThreshold ?? 2,
        isPublished: prodIsPublished
      });
      setIsProductModalOpen(false);
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement');
    }
  };

  // Order transition helpers
  const runOrderTransition = async (orderId: string, status: OrderStatus, reason?: string) => {
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, status, reason);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur de mise à jour');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleConfirmRejection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingOrderId) return;
    const reason = rejectionReason.trim() || 'Rupture de stock ou indisponibilité';
    const targetId = rejectingOrderId;
    setRejectingOrderId(null);
    setRejectionReason('');
    await runOrderTransition(targetId, 'rejected', reason);
  };

  const handleConfirmCancellation = async () => {
    if (!cancellingOrderId) return;
    const targetId = cancellingOrderId;
    setCancellingOrderId(null);
    await runOrderTransition(targetId, 'cancelled', 'Annulé par le commerçant');
  };

  // Handle Subscription Flooz / Mixx submission (async + canonique + anti-doublon)
  const handleSubmitSubPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPilotPaymentsDisabled) {
      setPaymentSubmitError(PILOT_PAYMENTS_DISABLED_MESSAGE);
      showToast(PILOT_PAYMENTS_DISABLED_MESSAGE);
      return;
    }
    if (isSubmittingPayment) return;
    setPaymentSubmitError(null);

    if (!subRef.trim() || subRef.trim().length < 4) {
      const msg = 'Veuillez saisir une référence SMS valide (au moins 4 caractères).';
      setPaymentSubmitError(msg);
      showToast(msg);
      return;
    }
    const phoneCheck = validateTogolesePhone(subSenderPhone);
    if (!phoneCheck.isValid) {
      const msg = 'Numéro émetteur togolais invalide (8 chiffres attendus, ex: 90 12 34 56).';
      setPaymentSubmitError(msg);
      showToast(msg);
      return;
    }
    if (subProofUrl.trim().length > 1000) {
      const msg = 'Le lien de la capture dépasse 1000 caractères. Utilisez le bouton Téléverser photo.';
      setPaymentSubmitError(msg);
      showToast(msg);
      return;
    }

    const amount = getPlanAmountXOF(subPlan, subPeriod);
    setIsSubmittingPayment(true);
    try {
      await submitPaymentProof({
        storeId: store.id,
        merchantId: activeUid,
        merchantEmail: firebaseUser?.email || currentUser?.email || '',
        plan: subPlan,
        period: subPeriod,
        amountXOF: amount,
        provider: subProvider,
        senderPhoneNumber: phoneCheck.cleaned,
        transactionReference: subRef.trim(),
        screenshotProofUrl: subProofUrl.trim()
      });

      setSubRef('');
      setSubProofUrl('');
      setPaymentSubmitError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de la soumission du paiement';
      setPaymentSubmitError(msg);
      showToast(msg);
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  // Settings delivery zones helpers
  const handleAddDeliveryZone = () => {
    if (!newZoneName.trim()) {
      setSettingsError('Veuillez saisir un nom de zone (ex: Lomé Centre, Agoè...).');
      return;
    }
    setSettingsError(null);
    setSettingZones((prev) => [
      ...prev,
      {
        id: `zone_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: newZoneName.trim(),
        feeXOF: Math.max(0, Number(newZoneFee) || 0),
        estimatedTime: newZoneTime.trim() || '2h à 4h'
      }
    ]);
    setNewZoneName('');
    setNewZoneFee(1000);
    setNewZoneTime('2h à 4h');
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);

    if (settingName.trim().length < 2) {
      setSettingsError('Le nom de la boutique doit comporter au moins 2 caractères.');
      return;
    }
    if (!settingNeighborhood.trim()) {
      setSettingsError('Veuillez indiquer le quartier ou secteur de la boutique.');
      return;
    }
    const waVal = validateTogolesePhone(settingWhatsapp);
    if (!waVal.isValid) {
      setSettingsError('Numéro WhatsApp invalide (8 chiffres togolais attendus).');
      return;
    }
    let cleanCall = '';
    if (settingCall.trim() && settingCall.trim() !== '+228') {
      const cVal = validateTogolesePhone(settingCall);
      if (!cVal.isValid) {
        setSettingsError('Numéro d’appel direct invalide.');
        return;
      }
      cleanCall = cVal.cleaned;
    }
    let cleanFlooz = '';
    if (settingFlooz.trim() && settingFlooz.trim() !== '+228') {
      const fVal = validateTogolesePhone(settingFlooz);
      if (!fVal.isValid) {
        setSettingsError('Numéro Moov Flooz personnel invalide.');
        return;
      }
      cleanFlooz = fVal.cleaned;
    }
    let cleanMixx = '';
    if (settingMixx.trim() && settingMixx.trim() !== '+228') {
      const mVal = validateTogolesePhone(settingMixx);
      if (!mVal.isValid) {
        setSettingsError('Numéro Yas Mixx personnel invalide.');
        return;
      }
      cleanMixx = mVal.cleaned;
    }
    if (settingLogoUrl.trim().length > 1000 || settingBannerUrl.trim().length > 1000) {
      setSettingsError('Les URLs de logo ou bannière ne doivent pas dépasser 1000 caractères (utilisez le téléversement d’image sécurisé Cloudinary).');
      return;
    }
    if (!isValidPublicImageUrl(settingLogoUrl) || !isValidPublicImageUrl(settingBannerUrl)) {
      setSettingsError('Les URLs de logo et bannière doivent utiliser https:// ou un téléversement Cloudinary.');
      return;
    }
    if (!settingPickupEnabled && !settingHomeDeliveryEnabled) {
      setSettingsError('Activez au moins un mode de réception (Livraison ou Retrait sur place).');
      return;
    }

    let cleanSocialLinks: StoreSocialLinks = {};
    try {
      cleanSocialLinks = sanitizeStoreSocialLinks({
        facebook: settingFacebook,
        instagram: settingInstagram,
        tiktok: settingTiktok
      });
    } catch (socialErr) {
      setSettingsError(
        socialErr instanceof Error ? socialErr.message : 'Lien réseau social invalide.'
      );
      return;
    }

    setSavingSettings(true);
    try {
      await saveStore({
        id: store.id,
        ownerId: store.ownerId,
        slug: store.slug,
        name: settingName.trim().slice(0, 100),
        description: settingDesc.trim().slice(0, 1000),
        sector: settingSector,
        city: settingCity,
        neighborhood: settingNeighborhood.trim().slice(0, 100),
        addressDetails: settingAddressDetails.trim().slice(0, 250),
        logoUrl: settingLogoUrl.trim(),
        bannerUrl: settingBannerUrl.trim(),
        whatsappNumber: waVal.cleaned,
        callNumber: cleanCall,
        floozNumber: cleanFlooz,
        mixxNumber: cleanMixx,
        socialLinks: cleanSocialLinks,
        businessHours: settingBusinessHours,
        freeDeliveryThresholdXOF: Math.max(0, Math.round(settingFreeDeliveryThreshold || 0)),
        promoCodes: settingPromoCodes,
        deliverySettings: {
          pickupEnabled: settingPickupEnabled,
          pickupAddress: settingPickupAddress.trim() || 'Retrait en boutique',
          homeDeliveryEnabled: settingHomeDeliveryEnabled,
          zones: settingZones
        }
      });
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOpenFullFaq = (category: MerchantFaqCategory = 'all') => {
    setFaqInitialCategory(category);
    setActiveTab('faq');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFaqAction = (actionId: MerchantFaqActionId) => {
    switch (actionId) {
      case 'open_settings_identity':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-identity');
        break;
      case 'open_settings_visuals':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-visuals');
        break;
      case 'open_settings_contacts':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-contacts');
        break;
      case 'open_settings_delivery':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-delivery');
        break;
      case 'open_products':
        setActiveTab('products');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open_orders':
        setActiveTab('orders');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open_storefront':
        navigateTo({ type: 'store_public', slug: store.slug });
        break;
      case 'copy_store_link':
        handleCopyStoreLink();
        break;
      case 'open_qr_modal':
        handleOpenQrModal();
        break;
    }
  };

  const handleQuickStartAction = (actionId: QuickStartActionId) => {
    switch (actionId) {
      case 'focus_create_store':
      case 'open_settings_identity':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-identity');
        break;
      case 'open_settings_contacts':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-contacts');
        break;
      case 'add_first_product':
        setActiveTab('products');
        handleOpenAddProduct();
        break;
      case 'open_products':
        setActiveTab('products');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'copy_store_link':
        handleCopyStoreLink();
        showToast('Lien de votre boutique copié ! Partagez-le sur WhatsApp.');
        break;
      case 'open_qr_modal':
        handleOpenQrModal();
        break;
      case 'open_faq':
        handleOpenFullFaq('all');
        break;
    }
  };

  const handleTutorialAction = (actionId: TutorialActionId) => {
    switch (actionId) {
      case 'open_settings_contacts':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-contacts');
        break;
      case 'open_settings_delivery':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-delivery');
        break;
      case 'open_settings_visuals':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-visuals');
        break;
      case 'add_product':
        setActiveTab('products');
        handleOpenAddProduct();
        break;
      case 'open_products':
        setActiveTab('products');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open_orders':
        setActiveTab('orders');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'copy_store_link':
        handleCopyStoreLink();
        showToast('Lien de votre boutique copié ! Partagez-le sur WhatsApp.');
        break;
      case 'open_qr_modal':
        handleOpenQrModal();
        break;
      case 'open_storefront':
        navigateTo({ type: 'store_public', slug: store.slug });
        break;
    }
  };

  const handleSeoDiagnosticAction = (actionId: SeoDiagnosticActionId) => {
    switch (actionId) {
      case 'open_settings_identity':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-identity');
        break;
      case 'open_settings_visuals':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-visuals');
        break;
      case 'open_settings_contacts':
        setActiveTab('settings');
        setPendingScrollAnchor('settings-contacts');
        break;
      case 'add_product':
        setActiveTab('products');
        handleOpenAddProduct();
        break;
      case 'open_products':
        setActiveTab('products');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'activate_store':
        if (!store.isActive) {
          toggleStoreActive(store.id, true);
        }
        break;
      case 'edit_socials':
        break;
    }
  };

  return (
    <div className="min-h-screen bg-[#FCFBF7] pb-20">
      {/* Merchant Hub Header */}
      <div className="bg-white border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          {/* Platform Identity Bar */}
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-stone-100">
            <div className="flex items-center gap-2.5">
              <img
                src={MINISTORE_LOGO_URL}
                alt="Logo MINISTORE Togo"
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain rounded-lg bg-[#FDF4DE] p-0.5 shadow-2xs shrink-0"
              />
              <span className="text-xs font-extrabold text-stone-900 tracking-tight">MINISTORE <span className="text-[#0F5132] font-bold">Togo</span></span>
              <span className="text-stone-300">·</span>
              <span className="text-xs text-stone-600 font-medium">Espace Vendeur & Gestion</span>
            </div>
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
              store.isActive
                ? 'text-[#0F5132] bg-emerald-50 border-emerald-200'
                : 'text-amber-800 bg-amber-50 border-amber-200'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${store.isActive ? 'bg-[#0F5132] animate-pulse' : 'bg-amber-500'}`}></span>
              {store.isActive ? 'Boutique en ligne' : 'Boutique en pause'}
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {store.logoUrl ? (
                <img
                  src={store.logoUrl}
                  alt={store.name}
                  className="w-14 h-14 rounded-xl object-cover border border-stone-200 shadow-xs shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[#0F5132] text-white font-extrabold flex items-center justify-center text-xl shadow-xs shrink-0">
                  {store.name.charAt(0)}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{store.name}</h1>
                  {userStores.length > 1 && (
                    <select
                      value={store.id}
                      onChange={(e) => setActiveMerchantStoreId(e.target.value)}
                      className="text-xs bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 font-semibold focus:ring-2 focus:ring-blue-600 outline-none transition-colors cursor-pointer"
                      title="Changer de boutique active"
                    >
                      {userStores.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.city})
                        </option>
                      ))}
                    </select>
                  )}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                    effectiveSub.isExpired
                      ? 'bg-rose-100 text-rose-800'
                      : effectiveSub.plan === 'business'
                      ? 'bg-amber-100 text-amber-800'
                      : effectiveSub.plan === 'starter'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    Plan {effectiveSub.plan}
                    {effectiveSub.isExpired
                      ? ' (Expiré)'
                      : effectiveSub.isTrialActive
                      ? ` (Pilote 30j${effectiveSub.daysRemaining !== null ? ` · ${effectiveSub.daysRemaining}j restants` : ''})`
                      : effectiveSub.isPendingVerification
                      ? ' (Validation en cours)'
                      : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                  <span>/boutique/{store.slug}</span>
                  <span aria-hidden="true">·</span>
                  <span>{store.city} ({store.neighborhood})</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700 font-semibold">
                    {publishedProductsCount} / {effectiveSub.maxProducts} produits publiés
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyStoreLink}
                className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4 text-[#0F5132]" /> : <Copy className="w-4 h-4 text-stone-500" />}
                <span>{copiedLink ? 'Lien copié' : 'Copier lien'}</span>
              </button>

              <button
                onClick={handleOpenQrModal}
                className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <QrCode className="w-4 h-4 text-[#0F5132]" />
                <span>QR Code</span>
              </button>

              <button
                onClick={() => navigateTo({ type: 'store_public', slug: store.slug })}
                className="px-3.5 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>Voir ma vitrine</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </button>

              <button
                onClick={() => {
                  setNewStoreError(null);
                  setIsNewStoreModalOpen(true);
                }}
                className="px-3 py-2 border border-stone-300 hover:bg-[#F7F2E8] text-stone-700 text-xs font-semibold rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#0F5132]" />
                <span>Nouvelle boutique</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-6 overflow-x-auto border-t border-slate-100 pt-3">
            {[
              { id: 'overview', label: 'Vue d’ensemble', icon: StoreIcon },
              { id: 'products', label: `Produits (${storeProducts.length})`, icon: Package },
              { id: 'orders', label: `Commandes (${storeOrders.length})`, badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined, icon: Truck },
              { id: 'subscription', label: 'Abonnement & Flooz/Mixx', icon: Zap },
              { id: 'settings', label: 'Paramètres', icon: Settings },
              { id: 'faq', label: 'Aide & FAQ', icon: HelpCircle }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as MerchantDashboardTab)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div key={activeTab} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 view-tab-enter">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {!store.isActive && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-4 text-xs text-amber-900">
                <div>
                  <strong>Boutique en pause :</strong> votre vitrine n’apparaît pas dans l’annuaire public tant que vous ne la réactivez pas.
                </div>
                <button
                  onClick={() => toggleStoreActive(store.id, true)}
                  className="px-3.5 py-1.5 bg-amber-900 text-white font-semibold rounded-lg shrink-0"
                >
                  Réactiver maintenant
                </button>
              </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-medium">Revenu cumulé estimé</p>
                <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                  {formatXOF(store.metrics.totalRevenueXOF)}
                </p>
                <p className="text-[11px] text-emerald-600 mt-1">Encaissé directement par vous</p>
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-medium">Commandes reçues</p>
                <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                  {storeOrders.length}
                </p>
                <p className="text-[11px] text-blue-600 mt-1">
                  {pendingOrdersCount} en attente de confirmation
                </p>
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-medium">Articles publiés</p>
                <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                  {publishedProductsCount} <span className="text-xs text-slate-400">/ {effectiveSub.maxProducts}</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Forfait {effectiveSub.plan}{effectiveSub.isExpired ? ' (expiré)' : ''}
                </p>
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-medium">Note client moyenne</p>
                <p className="text-xl sm:text-2xl font-bold font-mono text-amber-600 mt-1 flex items-center gap-1">
                  ★ {store.metrics.ratingAvg.toFixed(1)}
                  <span className="text-xs text-slate-400">({store.metrics.reviewCount} avis)</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">Avis après livraison</p>
              </div>
            </div>

            {/* Visual Sales Analytics (7/30 days chart & top products) */}
            <MerchantAnalyticsPanel orders={storeOrders} />

            {/* Banner: Pending Orders Alert */}
            {pendingOrdersCount > 0 && (
              <div className="p-4 bg-[#FDF4DE] border border-amber-200 rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#0F5132] text-white flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-stone-900">
                      Vous avez {pendingOrdersCount} commande{pendingOrdersCount > 1 ? 's' : ''} en attente !
                    </h4>
                    <p className="text-xs text-stone-700">
                      Confirmez-les rapidement pour réserver le stock et rassurer vos acheteurs togolais.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setActiveTab('orders');
                    setOrderFilter('pending');
                  }}
                  className="px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl shrink-0 shadow-xs cursor-pointer"
                >
                  Gérer les commandes
                </button>
              </div>
            )}

            {/* Quick Start Onboarding Checklist */}
            <QuickStartGuide
              store={store}
              storeProducts={storeProducts}
              ordersCount={storeOrders.length}
              hasSharedStore={hasSharedStore}
              onToggleSharedStore={updateSharedStoreFlag}
              onAction={handleQuickStartAction}
              onOpenTutorial={handleOpenTutorialVideo}
              variant="dashboard"
            />

            {/* Quick Share Widget */}
            <div className="p-6 bg-white rounded-2xl border border-stone-200 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-stone-400">
                Partager ma boutique sur WhatsApp & Réseaux
              </h3>
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/boutique/${store.slug}`}
                  className="w-full text-xs font-mono font-medium px-3 py-2.5 bg-[#FCFBF7] border border-stone-200 rounded-xl text-stone-700"
                />
                <button
                  onClick={handleCopyStoreLink}
                  className="w-full sm:w-auto px-4 py-2.5 bg-stone-900 text-white text-xs font-semibold rounded-xl hover:bg-stone-800 shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedLink ? 'Copié !' : 'Copier'}</span>
                </button>
                <button
                  onClick={handleOpenQrModal}
                  className="w-full sm:w-auto px-4 py-2.5 bg-[#0F5132] text-white text-xs font-semibold rounded-xl hover:bg-[#0A3822] shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Télécharger QR Code</span>
                </button>
              </div>
            </div>

            {/* Compact Merchant SEO Diagnostic Card */}
            <MerchantSeoDiagnostic
              store={store}
              storeProducts={storeProducts}
              mode="compact"
              onAction={handleSeoDiagnosticAction}
              onOpenFullDiagnostic={() => {
                setActiveTab('settings');
                setPendingScrollAnchor('settings-seo');
              }}
              onNotify={showToast}
            />

            {/* Apprendre à utiliser MINISTORE (capsules vidéo & liens intégrés) */}
            <LearnMinistoreSection
              store={store}
              maxProducts={effectiveSub.maxProducts}
              maxImagesPerProduct={effectiveSub.maxImagesPerProduct}
              planLabel={effectiveSub.plan.toUpperCase()}
              isPilotPaymentsDisabled={isPilotPaymentsDisabled}
              mode="compact"
              externalOpenRequest={tutorialLaunchRequest}
              onExternalRequestHandled={() => setTutorialLaunchRequest(null)}
              onAction={handleTutorialAction}
              onOpenLearningHub={() => handleOpenFullFaq('all')}
            />

            {/* Compact Interactive FAQ */}
            <MerchantFaq
              store={store}
              storeProducts={storeProducts}
              publishedProductsCount={publishedProductsCount}
              maxProducts={effectiveSub.maxProducts}
              maxImagesPerProduct={effectiveSub.maxImagesPerProduct}
              planLabel={effectiveSub.plan.toUpperCase()}
              isPilotPaymentsDisabled={isPilotPaymentsDisabled}
              mode="compact"
              hideReadinessStrip
              onAction={handleFaqAction}
              onOpenFullFaq={handleOpenFullFaq}
            />
          </div>
        )}

        {/* TAB 2: PRODUCTS & CATALOG */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">Catalogue des produits</h3>
                <p className="text-xs text-stone-500">
                  {publishedProductsCount} article(s) publié(s) sur un maximum de {effectiveSub.maxProducts} autorisés par votre forfait ({effectiveSub.plan.toUpperCase()} · {effectiveSub.maxImagesPerProduct} photos/article).
                </p>
              </div>

              <button
                onClick={handleOpenAddProduct}
                disabled={isLimitReached}
                className={`px-4 py-2.5 text-xs font-semibold rounded-xl flex items-center gap-2 shadow-xs transition-colors cursor-pointer ${
                  isLimitReached
                    ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                    : 'bg-[#0F5132] hover:bg-[#0A3822] text-white'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un produit</span>
              </button>
            </div>

            {effectiveSub.isExpired && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="flex items-start gap-2.5 text-rose-900">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Essai gratuit ou abonnement expiré :</strong> votre boutique est revenue automatiquement aux limites du forfait Gratuit ({effectiveSub.maxProducts} produits publiés max). Vos articles existants sont conservés sans suppression.
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('subscription')}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg shrink-0 self-start sm:self-center"
                >
                  Renouveler
                </button>
              </div>
            )}

            {isLimitReached && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5 text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>
                    Vous avez atteint le plafond de <strong>{effectiveSub.maxProducts} produits</strong> de l'offre {effectiveSub.plan.toUpperCase()}.
                    Passez à l'offre Starter ({SUBSCRIPTION_PLANS.starter.maxProducts}) ou Business ({SUBSCRIPTION_PLANS.business.maxProducts}) pour publier plus d'articles.
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('subscription')}
                  className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg shrink-0"
                >
                  Changer de forfait
                </button>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              {storeProducts.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <Package className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-800">Votre catalogue est encore vide</p>
                  <p className="text-xs text-slate-500">Ajoutez votre premier article avec photo, prix en FCFA et stock disponible.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {storeProducts.map((p) => {
                    const mainImg = (p.images.find((i) => i.isMain) || p.images[0])?.url || DEFAULT_PRODUCT_IMAGE_URL;
                    return (
                      <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FCFBF7] transition-colors">
                        <div className="flex items-center gap-3.5">
                          <div className="relative shrink-0">
                            <img
                              src={mainImg}
                              alt={p.title}
                              onError={(e) => {
                                if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                                  e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                                }
                              }}
                              className="w-14 h-14 object-cover rounded-lg bg-[#F7F2E8]"
                            />
                            {p.images.length > 1 && (
                              <span className="absolute -bottom-1 -right-1 text-[9px] font-bold bg-[#0F5132] text-white px-1.5 py-0.2 rounded-full">
                                {p.images.length}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs sm:text-sm font-semibold text-slate-900 line-clamp-1">{p.title}</h4>
                              {!p.isPublished && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                                  Brouillon
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                              <span className="font-medium text-slate-600">{p.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-bold text-slate-900">{formatXOF(p.priceXOF)}</span>
                              {p.hasVariants && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-blue-600 font-medium">{p.variants?.length} variantes</span>
                                </>
                              )}
                            </div>
                            <div className="mt-1">
                              {p.stockQuantity <= 0 ? (
                                <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">Rupture de stock</span>
                              ) : p.stockQuantity <= p.lowStockThreshold ? (
                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">Stock faible ({p.stockQuantity})</span>
                              ) : (
                                <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Stock disponible : {p.stockQuantity}</span>
                              )}
                              {p.reservedQuantity > 0 && (
                                <span className="ml-1.5 text-[10px] text-blue-700 font-medium">({p.reservedQuantity} réservé)</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleDuplicateProduct(p)}
                            className="p-2 text-slate-600 hover:text-[#0F5132] hover:bg-[#E9F5EE] rounded-lg transition-colors cursor-pointer"
                            title="Dupliquer ce produit"
                            aria-label={`Dupliquer ${p.title}`}
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditProduct(p)}
                            className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Modifier"
                            aria-label={`Modifier ${p.title}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(p)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Supprimer"
                            aria-label={`Supprimer ${p.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: ORDERS & TRANSACTIONAL STOCKS */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {(
                  [
                    { id: 'all', label: 'Toutes' },
                    { id: 'pending', label: 'En attente' },
                    { id: 'confirmed', label: 'Confirmées' },
                    { id: 'preparing', label: 'En préparation' },
                    { id: 'ready', label: 'Prêtes' },
                    { id: 'delivered', label: 'Livrées' },
                    { id: 'cancelled', label: 'Annulées' }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setOrderFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                      orderFilter === f.id
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportOrdersCsv}
                className={`px-3.5 py-2 border text-xs font-semibold rounded-lg flex items-center gap-1.5 shrink-0 self-start sm:self-auto ${
                  effectiveSub.csvExportEnabled
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-amber-50 hover:text-amber-800'
                }`}
                title={
                  effectiveSub.csvExportEnabled
                    ? 'Télécharger les commandes en CSV'
                    : 'Export CSV réservé au forfait Business Pro'
                }
              >
                {effectiveSub.csvExportEnabled ? (
                  <Download className="w-3.5 h-3.5 text-blue-600" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>
                  {effectiveSub.csvExportEnabled ? 'Exporter CSV (Excel)' : 'Export CSV (Business Pro)'}
                </span>
              </button>
            </div>

            {/* Offline / Local Cache Sync Status Strip */}
            {(() => {
              const lastSync = formatLastSyncTime(ordersLastSyncedAtByStore[store.id]);
              const isUsingCache = Boolean(ordersUsingCacheByStore[store.id]);
              const isDegraded = connectionStatus !== 'online' || isUsingCache;
              if (!isDegraded && !lastSync) return null;

              return (
                <div
                  className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    isDegraded
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isDegraded ? (
                      <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
                    ) : (
                      <Check className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
                    )}
                    <span className="truncate">
                      {connectionStatus === 'offline'
                        ? `Mode hors ligne · ${storeOrders.length} commande(s) consultable(s) en cache`
                        : connectionStatus === 'unstable'
                        ? `Connexion instable · Affichage du cache local (${storeOrders.length})`
                        : isUsingCache
                        ? `Affichage depuis le cache local (${storeOrders.length})`
                        : `Commandes synchronisées`}
                      {lastSync ? ` · Dernière synchro : ${lastSync}` : ''}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      void checkConnectionNow();
                    }}
                    disabled={isCheckingConnection}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                      isDegraded
                        ? 'bg-white border-amber-300 text-amber-900 hover:bg-amber-100'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <RefreshCw
                      className={`w-3 h-3 shrink-0 ${isCheckingConnection ? 'animate-spin' : ''}`}
                    />
                    <span>{isCheckingConnection ? 'Vérification…' : 'Actualiser'}</span>
                  </button>
                </div>
              );
            })()}

            {/* Real-time new order alerts bar */}
            <div className="px-4 py-3 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                {orderAlertPrefs.browserEnabled ? (
                  <BellRing className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                ) : (
                  <Bell className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    Alertes temps réel de nouvelle commande
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {browserNotificationPermission === 'denied'
                      ? 'Notifications bloquées par le navigateur — autorisez-les dans les réglages du site pour être averti en arrière-plan.'
                      : browserNotificationPermission === 'unsupported'
                      ? 'Bandeau visuel et alerte sonore actifs lorsque ce tableau de bord est ouvert.'
                      : 'Soyez averti instantanément par bandeau, son et notification PWA dès qu’un client commande.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setOrderSoundEnabled(!orderAlertPrefs.soundEnabled)}
                  aria-pressed={orderAlertPrefs.soundEnabled}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    orderAlertPrefs.soundEnabled
                      ? 'bg-[#E9F5EE] border-[#0F5132]/30 text-[#0F5132]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {orderAlertPrefs.soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span>{orderAlertPrefs.soundEnabled ? 'Son actif' : 'Son coupé'}</span>
                </button>

                {browserNotificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={() => void toggleBrowserOrderAlerts()}
                    aria-pressed={orderAlertPrefs.browserEnabled && browserNotificationPermission === 'granted'}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      orderAlertPrefs.browserEnabled && browserNotificationPermission === 'granted'
                        ? 'bg-[#E9F5EE] border-[#0F5132]/30 text-[#0F5132]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {orderAlertPrefs.browserEnabled && browserNotificationPermission === 'granted' ? (
                      <BellRing className="w-3.5 h-3.5" />
                    ) : (
                      <Bell className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {orderAlertPrefs.browserEnabled && browserNotificationPermission === 'granted'
                        ? 'Notifs PWA actives'
                        : 'Activer notifs PWA'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={testOrderAlert}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Tester
                </button>
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="p-12 bg-white rounded-2xl border border-slate-200 text-center">
                <p className="text-sm font-semibold text-slate-800">Aucune commande dans cette catégorie</p>
                <p className="text-xs text-slate-500 mt-1">
                  Les nouvelles commandes passées sur votre vitrine web ou WhatsApp apparaîtront ici.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((ord) => {
                  const isBusy = updatingOrderId === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-mono font-bold text-slate-900">
                            #{ord.orderCode}
                          </span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                            ord.status === 'confirmed' || ord.status === 'preparing' || ord.status === 'ready'
                              ? 'bg-blue-100 text-blue-800'
                              : ord.status === 'delivered' || ord.status === 'picked_up'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {ord.status.toUpperCase()}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">
                            · {ord.source === 'whatsapp_direct' ? 'WhatsApp' : 'Web MINISTORE'}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600">
                          <strong>{ord.customerInfo.fullName}</strong> ({ord.customerInfo.phone}) ·{' '}
                          {ord.deliveryMode === 'delivery'
                            ? `Livraison à ${ord.customerInfo.city} (${ord.customerInfo.neighborhood})`
                            : 'Retrait sur place'}
                        </div>

                        <div className="text-xs text-slate-500">
                          {ord.items.map((i) => `${i.quantity}x ${i.title}${i.variantLabel ? ` (${i.variantLabel})` : ''}`).join(', ')}
                        </div>

                        {ord.rejectionReason && (
                          <p className="text-[11px] text-rose-700 font-medium">
                            Motif : {ord.rejectionReason}
                          </p>
                        )}

                        {ord.stockReserved && (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                            <span>Stock réservé automatiquement</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col md:items-end gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                        <span className="text-base font-mono font-bold text-slate-900 tabular-nums">
                          {formatXOF(ord.totalXOF)}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.status === 'pending' && (
                            <>
                              <button
                                disabled={isBusy}
                                onClick={() => runOrderTransition(ord.id, 'confirmed')}
                                className="px-3 py-1.5 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                              >
                                {isBusy ? 'Mise à jour...' : 'Confirmer (Réserver stock)'}
                              </button>
                              <button
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectionReason('');
                                  setRejectingOrderId(ord.id);
                                }}
                                className="px-3 py-1.5 bg-stone-100 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 text-stone-700 text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                Refuser
                              </button>
                            </>
                          )}

                          {ord.status === 'confirmed' && (
                            <button
                              disabled={isBusy}
                              onClick={() => runOrderTransition(ord.id, 'preparing')}
                              className="px-3 py-1.5 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                            >
                              {isBusy ? 'Mise à jour...' : 'Marquer en préparation'}
                            </button>
                          )}

                          {ord.status === 'preparing' && (
                            <button
                              disabled={isBusy}
                              onClick={() => runOrderTransition(ord.id, 'ready')}
                              className="px-3 py-1.5 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                            >
                              {isBusy ? 'Mise à jour...' : 'Prête pour expédition'}
                            </button>
                          )}

                          {ord.status === 'ready' && (
                            <button
                              disabled={isBusy}
                              onClick={() =>
                                runOrderTransition(ord.id, ord.deliveryMode === 'delivery' ? 'delivered' : 'picked_up')
                              }
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg shadow-xs"
                            >
                              {isBusy ? 'Validation...' : 'Valider livraison (Vente terminée)'}
                            </button>
                          )}

                          {(ord.status === 'confirmed' || ord.status === 'preparing') && (
                            <button
                              disabled={isBusy}
                              onClick={() => setCancellingOrderId(ord.id)}
                              className="px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-60 rounded-lg cursor-pointer"
                            >
                              Annuler
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setReceiptOrder(ord)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Ouvrir le reçu / bon de commande imprimable (PDF)"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Reçu / PDF</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SUBSCRIPTION & FLOOZ/MIXX PAYMENTS */}
        {activeTab === 'subscription' && (
          <div className="space-y-6 max-w-4xl">
            {hasPendingPayment && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-xs text-amber-900">
                <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Vérification Flooz / Mixx en cours :</strong> Votre dernier justificatif a bien été transmis au Super-Admin MINISTORE Togo. Votre forfait sera activé dès validation de l’encaissement.
                </div>
              </div>
            )}

            {latestRejectedPayment && !hasPendingPayment && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-xs text-rose-900">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Dernier paiement rejeté ({latestRejectedPayment.transactionReference}) :</strong>{' '}
                  {latestRejectedPayment.rejectionReason || 'Référence non confirmée.'}
                </div>
              </div>
            )}

            {/* Current Active Plan Card */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  Votre abonnement actuel
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  Forfait {effectiveSub.plan.toUpperCase()}{' '}
                  {effectiveSub.isTrialActive
                    ? '— Pilote Gratuit 30 Jours'
                    : effectiveSub.isExpired
                    ? '— Essai / Abonnement expiré (retour Gratuit)'
                    : ''}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Capacité effective : jusqu'à {effectiveSub.maxProducts} produits publiés · {effectiveSub.maxImagesPerProduct} photos/produit · 0% de commission sur vos ventes.
                </p>
                {(effectiveSub.expiresAt || store.subscription.currentPeriodEnd) && (
                  <p className="text-xs text-slate-600 font-mono mt-2">
                    {effectiveSub.isExpired ? 'Expiré le' : 'Échéance'} :{' '}
                    {new Date(effectiveSub.expiresAt || store.subscription.currentPeriodEnd!).toLocaleDateString('fr-TG', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                    {effectiveSub.daysRemaining !== null && !effectiveSub.isExpired
                      ? ` (${effectiveSub.daysRemaining} jour${effectiveSub.daysRemaining > 1 ? 's' : ''} restant${effectiveSub.daysRemaining > 1 ? 's' : ''})`
                      : ''}
                  </p>
                )}
              </div>

              <div className="text-right">
                <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                  {formatXOF(effectiveSub.monthlyPriceXOF)}
                </span>
                <span className="text-xs text-slate-500"> / mois</span>
              </div>
            </div>

            {/* Flooz & Mixx Payment Submission Form (disabled during pilot phase) */}
            {isPilotPaymentsDisabled ? (
              <div className="p-6 bg-white rounded-2xl border border-emerald-200 shadow-xs space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F5132] border border-emerald-200 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-[#0F5132]">
                      Phase Pilote Gratuite
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      Paiements d’abonnements désactivés pendant le pilote
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {PILOT_PAYMENTS_DISABLED_MESSAGE} Votre boutique reste active gratuitement avec votre offre actuelle
                      et 0% de commission sur vos ventes. N’effectuez aucun transfert Flooz ou Mixx pour votre abonnement
                      durant cette période.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">Forfait Starter</span>
                      <span className="text-xs font-mono text-slate-500">{formatXOF(SUBSCRIPTION_PLANS.starter.monthlyPriceXOF)}/mois</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Jusqu’à {SUBSCRIPTION_PLANS.starter.maxProducts} produits publiés · {SUBSCRIPTION_PLANS.starter.maxImagesPerProduct} photos/produit
                    </p>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="mt-2 w-full py-2 px-3 rounded-lg bg-slate-200 text-slate-500 text-xs font-semibold cursor-not-allowed"
                    >
                      Indisponible pendant le pilote
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">Forfait Business Pro</span>
                      <span className="text-xs font-mono text-slate-500">{formatXOF(SUBSCRIPTION_PLANS.business.monthlyPriceXOF)}/mois</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Jusqu’à {SUBSCRIPTION_PLANS.business.maxProducts} produits publiés · {SUBSCRIPTION_PLANS.business.maxImagesPerProduct} photos/produit
                    </p>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="mt-2 w-full py-2 px-3 rounded-lg bg-slate-200 text-slate-500 text-xs font-semibold cursor-not-allowed"
                    >
                      Indisponible pendant le pilote
                    </button>
                  </div>
                </div>
              </div>
            ) : (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-6">
              <div className="flex items-start gap-3">
                <img
                  src={MINISTORE_LOGO_URL}
                  alt="MINISTORE Togo"
                  className="w-10 h-10 object-contain rounded-xl shrink-0 border border-slate-100 p-0.5 bg-white shadow-2xs"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Renouveler ou passer à une offre supérieure (Flooz / Mixx)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Effectuez le transfert mobile money vers le numéro officiel MINISTORE Togo, puis soumettez votre référence SMS ci-dessous.
                  </p>
                </div>
              </div>

              {/* Selector Plan, Period and Operator */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    1. Choisir le forfait
                  </label>
                  <select
                    value={subPlan}
                    onChange={(e) => setSubPlan(e.target.value as any)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 font-medium"
                  >
                    <option value="starter">Starter (jusqu'à {SUBSCRIPTION_PLANS.starter.maxProducts} produits · {formatXOF(SUBSCRIPTION_PLANS.starter.monthlyPriceXOF)}/mois)</option>
                    <option value="business">Business Pro (jusqu'à {SUBSCRIPTION_PLANS.business.maxProducts} produits · {formatXOF(SUBSCRIPTION_PLANS.business.monthlyPriceXOF)}/mois)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    2. Durée de validité
                  </label>
                  <select
                    value={subPeriod}
                    onChange={(e) => setSubPeriod(e.target.value as any)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 font-medium"
                  >
                    <option value="monthly">1 Mois (Mensuel)</option>
                    <option value="yearly">1 An (Annuel - 2 mois offerts)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    3. Opérateur Mobile Money
                  </label>
                  <select
                    value={subProvider}
                    onChange={(e) => setSubProvider(e.target.value as any)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 font-medium"
                  >
                    <option value="moov_flooz">Moov Money (Flooz)</option>
                    <option value="yas_mixx">Yas (Mixx by Togocom)</option>
                  </select>
                </div>
              </div>

              {/* Exact amount and official recipient */}
              <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    Montant exact à transférer
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-extrabold font-mono text-blue-900 tabular-nums">
                      {formatXOF(getPlanAmountXOF(subPlan, subPeriod))}
                    </span>
                    <span className="text-xs text-blue-700 font-medium">
                      pour le forfait {subPlan.toUpperCase()} ({subPeriod === 'yearly' ? '1 an' : '1 mois'})
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-lg border border-blue-200 shadow-2xs text-xs">
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Bénéficiaire officiel</span>
                  <span className="font-bold text-slate-900">
                    {subProvider === 'moov_flooz' ? MINISTORE_PAYMENT_CONFIG.moov.recipientName : MINISTORE_PAYMENT_CONFIG.yas.recipientName}
                  </span>
                  <p className="text-[11px] font-mono font-bold text-blue-700">
                    {subProvider === 'moov_flooz' ? MINISTORE_PAYMENT_CONFIG.moov.phoneFormatted : MINISTORE_PAYMENT_CONFIG.yas.phoneFormatted}
                  </p>
                </div>
              </div>

              {/* Official Payment Accounts Togo with Direct Copy Buttons */}
              <div>
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                  Coordonnées de transfert Mobile Money Togo
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Moov Money / Flooz Card */}
                  <div className={`p-4 rounded-xl border transition-all ${
                    subProvider === 'moov_flooz'
                      ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20'
                      : 'border-slate-200 bg-white'
                  }`}>
                    <div className="flex items-center justify-between font-bold text-xs text-blue-900 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                        <span className="text-sm font-bold">{MINISTORE_PAYMENT_CONFIG.moov.name}</span>
                      </div>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">
                        {MINISTORE_PAYMENT_CONFIG.moov.ussdCode}
                      </span>
                    </div>

                    <div className="my-2.5 p-2.5 rounded-lg bg-slate-900 text-white flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Numéro Moov destinataire</span>
                        <span className="text-lg font-mono font-bold tracking-wider text-white select-all">
                          {MINISTORE_PAYMENT_CONFIG.moov.phoneRaw}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyPaymentNumber(MINISTORE_PAYMENT_CONFIG.moov.phoneRaw, 'moov')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                          copiedMoovNumber
                            ? 'bg-emerald-600 text-white'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                      >
                        {copiedMoovNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedMoovNumber ? 'Copié !' : 'Copier'}</span>
                      </button>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-1">
                      <p className="font-semibold text-slate-700">Instructions Flooz :</p>
                      <p>1. Composez <strong>*155#</strong> sur votre téléphone Moov</p>
                      <p>2. Choisissez <strong>Transfert d'argent</strong></p>
                      <p>3. Numéro destinataire : <strong>{MINISTORE_PAYMENT_CONFIG.moov.phoneRaw}</strong></p>
                      <p>4. Montant : <strong>{formatXOF(getPlanAmountXOF(subPlan, subPeriod))}</strong></p>
                    </div>
                  </div>

                  {/* Yas Money / Mixx Card */}
                  <div className={`p-4 rounded-xl border transition-all ${
                    subProvider === 'yas_mixx'
                      ? 'border-amber-500 bg-amber-50/40 ring-2 ring-amber-500/20'
                      : 'border-slate-200 bg-white'
                  }`}>
                    <div className="flex items-center justify-between font-bold text-xs text-amber-900 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                        <span className="text-sm font-bold">{MINISTORE_PAYMENT_CONFIG.yas.name}</span>
                      </div>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                        {MINISTORE_PAYMENT_CONFIG.yas.ussdCode}
                      </span>
                    </div>

                    <div className="my-2.5 p-2.5 rounded-lg bg-slate-900 text-white flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Numéro Yas destinataire</span>
                        <span className="text-lg font-mono font-bold tracking-wider text-white select-all">
                          {MINISTORE_PAYMENT_CONFIG.yas.phoneRaw}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyPaymentNumber(MINISTORE_PAYMENT_CONFIG.yas.phoneRaw, 'yas')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                          copiedYasNumber
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-600 hover:bg-amber-500 text-white'
                        }`}
                      >
                        {copiedYasNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedYasNumber ? 'Copié !' : 'Copier'}</span>
                      </button>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-1">
                      <p className="font-semibold text-slate-700">Instructions Mixx :</p>
                      <p>1. Composez <strong>*145#</strong> sur votre téléphone Togocom</p>
                      <p>2. Choisissez <strong>Transfert d'argent</strong></p>
                      <p>3. Numéro destinataire : <strong>{MINISTORE_PAYMENT_CONFIG.yas.phoneRaw}</strong></p>
                      <p>4. Montant : <strong>{formatXOF(getPlanAmountXOF(subPlan, subPeriod))}</strong></p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Submission Form */}
              <form onSubmit={handleSubmitSubPayment} className="space-y-4 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Formulaire de soumission de la preuve de paiement
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Votre numéro de téléphone émetteur *
                    </label>
                    <input
                      type="tel"
                      required
                      value={subSenderPhone}
                      onChange={(e) => setSubSenderPhone(e.target.value)}
                      placeholder="+228 90 12 34 56"
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 font-mono"
                    />
                    <p className="text-[10px] text-slate-400 mt-0.5">Le numéro avec lequel vous avez effectué le transfert</p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ID / Référence SMS de la transaction *
                    </label>
                    <input
                      type="text"
                      required
                      value={subRef}
                      onChange={(e) => setSubRef(e.target.value)}
                      placeholder="Ex: FLZ-97965138 ou MIXX-71561850"
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 font-mono font-bold uppercase"
                    />
                    <p className="text-[10px] text-slate-400 mt-0.5">Indiquée dans le SMS de débit reçu de Moov ou Togocom</p>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Capture d'écran du SMS de confirmation (optionnel si référence exacte)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={subProofUrl}
                      onChange={(e) => setSubProofUrl(e.target.value)}
                      placeholder="https://... ou cliquez sur Téléverser photo"
                      className="flex-1 text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px]"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 cursor-pointer transition-colors shrink-0">
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>{uploadingProof ? 'Envoi...' : 'Téléverser photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadProof}
                        className="hidden"
                        disabled={uploadingProof}
                      />
                    </label>
                  </div>
                  {subProofUrl && (
                    <div className="mt-2 flex items-center gap-3">
                      <AuthorizedReceiptImage
                        src={subProofUrl}
                        alt="Aperçu du reçu"
                        className="w-16 h-16 object-cover rounded-lg border border-slate-200 bg-slate-50"
                      />
                      <button
                        type="button"
                        onClick={() => setSubProofUrl('')}
                        className="text-[11px] text-rose-600 font-semibold hover:underline"
                      >
                        Retirer la capture
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Vérification manuelle :</strong> Votre abonnement sera activé par l'administrateur MINISTORE
                    après vérification de la réception effective sur le compte Flooz (<strong>97965138</strong>) ou Mixx (<strong>71561850</strong>).
                  </span>
                </div>

                {paymentSubmitError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
                    {paymentSubmitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingPayment}
                  className="px-5 py-3 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow-xs flex items-center justify-center gap-2 w-full sm:w-auto cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isSubmittingPayment
                      ? 'Vérification et envoi...'
                      : 'Soumettre ma preuve de paiement pour validation'}
                  </span>
                </button>
              </form>
            </div>
            )}

            {/* Payment Submissions History */}
            {storePayments.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Historique de vos paiements Flooz & Mixx
                </h4>
                <div className="divide-y divide-slate-100">
                  {storePayments.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between text-xs gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">{p.transactionReference}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            p.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {p.status === 'approved' ? 'Validé' : p.status === 'rejected' ? 'Rejeté' : 'En attente de vérification'}
                          </span>
                        </div>
                        <p className="text-slate-500 text-[11px] mt-0.5">
                          {p.provider === 'moov_flooz' ? 'Moov Flooz' : 'Yas Mixx'} · {p.senderPhoneNumber} · Plan {p.plan.toUpperCase()} ({p.period})
                        </p>
                        {p.status === 'rejected' && p.rejectionReason && (
                          <p className="text-rose-600 text-[11px] mt-0.5">Motif : {p.rejectionReason}</p>
                        )}
                      </div>
                      <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                        {formatXOF(p.amountXOF)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: PERSISTENT STORE SETTINGS */}
        {activeTab === 'settings' && (
          <div className="space-y-6 max-w-4xl">
            <MerchantSeoDiagnostic
              id="settings-seo"
              store={store}
              storeProducts={storeProducts}
              mode="full"
              onAction={handleSeoDiagnosticAction}
              onApplySuggestedDescription={(desc) => {
                setSettingDesc(desc);
                setPendingScrollAnchor('settings-identity');
              }}
              onSaveSocialLinks={async (links) => {
                const sanitizedLinks = sanitizeStoreSocialLinks(links);
                await saveStore({
                  id: store.id,
                  ownerId: store.ownerId,
                  slug: store.slug,
                  name: store.name,
                  description: store.description,
                  sector: store.sector,
                  city: store.city,
                  neighborhood: store.neighborhood,
                  addressDetails: store.addressDetails,
                  logoUrl: store.logoUrl,
                  bannerUrl: store.bannerUrl,
                  whatsappNumber: store.whatsappNumber,
                  callNumber: store.callNumber,
                  floozNumber: store.floozNumber,
                  mixxNumber: store.mixxNumber,
                  socialLinks: sanitizedLinks,
                  deliverySettings: store.deliverySettings,
                  isActive: store.isActive
                });
                setSettingFacebook(sanitizedLinks.facebook || '');
                setSettingInstagram(sanitizedLinks.instagram || '');
                setSettingTiktok(sanitizedLinks.tiktok || '');
              }}
              onNotify={showToast}
            />
            <form onSubmit={handleSaveSettingsSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Paramètres complets de la boutique</h3>
                <p className="text-xs text-slate-500">
                  Toutes vos modifications sont sauvegardées et synchronisées sur votre vitrine publique.
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleStoreActive(store.id, !store.isActive)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 border transition-colors self-start ${
                  store.isActive
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200'
                    : 'bg-amber-600 text-white border-amber-700 hover:bg-emerald-600 hover:border-emerald-700'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{store.isActive ? 'Mettre en pause' : 'Réactiver la boutique'}</span>
              </button>
            </div>

            {/* Identity & Location */}
            <div id="settings-identity" className="space-y-4 scroll-mt-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Identité & Localisation</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Nom de la boutique *</label>
                  <input
                    type="text"
                    required
                    value={settingName}
                    onChange={(e) => setSettingName(e.target.value)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Secteur d’activité *</label>
                  <select
                    value={settingSector}
                    onChange={(e) => setSettingSector(e.target.value as StoreSector)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {SECTORS_LIST.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Description vitrine</label>
                <textarea
                  rows={2}
                  value={settingDesc}
                  onChange={(e) => setSettingDesc(e.target.value)}
                  placeholder="Présentez votre boutique et vos spécialités au Togo..."
                  className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Ville *</label>
                  <select
                    value={settingCity}
                    onChange={(e) => setSettingCity(e.target.value)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {TOGO_CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Quartier / Secteur *</label>
                  <input
                    type="text"
                    required
                    value={settingNeighborhood}
                    onChange={(e) => setSettingNeighborhood(e.target.value)}
                    placeholder="Ex: Tokoin Ramco"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Repère géographique précis</label>
                <input
                  type="text"
                  value={settingAddressDetails}
                  onChange={(e) => setSettingAddressDetails(e.target.value)}
                  placeholder="Ex: Boulevard du 13 Janvier, face station..."
                  className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Visual Assets (Logo & Banner) */}
            <div id="settings-visuals" className="space-y-4 pt-4 border-t border-slate-100 scroll-mt-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Visuels (Logo & Bannière)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Logo de la boutique</label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={settingLogoUrl}
                      onChange={(e) => setSettingLogoUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px]"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>{uploadingLogo ? '...' : 'Importer'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadStoreAsset(e, 'logo')}
                        className="hidden"
                        disabled={uploadingLogo}
                      />
                    </label>
                  </div>
                  {settingLogoUrl && (
                    <img src={settingLogoUrl} alt="Aperçu logo" className="mt-2 w-12 h-12 rounded-lg object-cover border border-slate-200" />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Bannière de couverture</label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={settingBannerUrl}
                      onChange={(e) => setSettingBannerUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px]"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>{uploadingBanner ? '...' : 'Importer'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadStoreAsset(e, 'banner')}
                        className="hidden"
                        disabled={uploadingBanner}
                      />
                    </label>
                  </div>
                  {settingBannerUrl && (
                    <img src={settingBannerUrl} alt="Aperçu bannière" className="mt-2 w-full h-12 rounded-lg object-cover border border-slate-200" />
                  )}
                </div>
              </div>
            </div>

            {/* Contacts & Mobile Money */}
            <div id="settings-contacts" className="space-y-4 pt-4 border-t border-slate-100 scroll-mt-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Contacts & Encaissements clients</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Numéro WhatsApp de réception des commandes *
                  </label>
                  <input
                    type="tel"
                    required
                    value={settingWhatsapp}
                    onChange={(e) => setSettingWhatsapp(e.target.value)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Numéro d’appel direct
                  </label>
                  <input
                    type="tel"
                    value={settingCall}
                    onChange={(e) => setSettingCall(e.target.value)}
                    placeholder="+228 90 XX XX XX"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Votre numéro Flooz (pour vos ventes clients)
                  </label>
                  <input
                    type="tel"
                    value={settingFlooz}
                    onChange={(e) => setSettingFlooz(e.target.value)}
                    placeholder="+228 99 XX XX XX"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Votre numéro Mixx (pour vos ventes clients)
                  </label>
                  <input
                    type="tel"
                    value={settingMixx}
                    onChange={(e) => setSettingMixx(e.target.value)}
                    placeholder="+228 90 XX XX XX"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Social Networks (Optional, publicly visible on storefront) */}
            <div id="settings-socials" className="space-y-4 pt-4 border-t border-slate-100 scroll-mt-6">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Réseaux sociaux (optionnel)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Affichés en icônes cliquables sur votre vitrine publique (adresses HTTPS complètes).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Page Facebook
                  </label>
                  <input
                    type="url"
                    value={settingFacebook}
                    onChange={(e) => setSettingFacebook(e.target.value)}
                    placeholder="https://www.facebook.com/maboutique"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Compte Instagram
                  </label>
                  <input
                    type="url"
                    value={settingInstagram}
                    onChange={(e) => setSettingInstagram(e.target.value)}
                    placeholder="https://www.instagram.com/maboutique"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Compte TikTok
                  </label>
                  <input
                    type="url"
                    value={settingTiktok}
                    onChange={(e) => setSettingTiktok(e.target.value)}
                    placeholder="https://www.tiktok.com/@maboutique"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>

            {/* Delivery & Pickup */}
            <div id="settings-delivery" className="space-y-4 pt-4 border-t border-slate-100 scroll-mt-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Livraison Togo & Retrait Boutique</h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingHomeDeliveryEnabled}
                    onChange={(e) => setSettingHomeDeliveryEnabled(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span className="font-semibold text-slate-800">Activer la livraison à domicile / bureau</span>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingPickupEnabled}
                    onChange={(e) => setSettingPickupEnabled(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span className="font-semibold text-slate-800">Activer le retrait gratuit en boutique</span>
                </label>
              </div>

              {settingPickupEnabled && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Adresse de retrait en boutique (Click & Collect)
                  </label>
                  <input
                    type="text"
                    value={settingPickupAddress}
                    onChange={(e) => setSettingPickupAddress(e.target.value)}
                    placeholder="Ex: Tokoin Ramco, ouvert lun-sam 8h30-19h"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {/* Delivery Zones Manager */}
              {settingHomeDeliveryEnabled && (
                <div className="space-y-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-[11px] font-bold text-slate-700 block">Zones et tarifs de livraison (FCFA)</span>
                  {settingZones.length === 0 ? (
                    <p className="text-[11px] text-slate-500 italic">Aucune zone configurée (tarif par défaut : 1 000 FCFA).</p>
                  ) : (
                    <div className="space-y-2">
                      {settingZones.map((z) => (
                        <div key={z.id} className="flex items-center justify-between gap-2 p-2.5 bg-white border border-slate-200 rounded-lg text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{z.name}</p>
                            <p className="text-[11px] text-slate-500 font-mono">
                              {formatXOF(z.feeXOF)} · {z.estimatedTime}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSettingZones((prev) => prev.filter((item) => item.id !== z.id))}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                            title="Retirer cette zone"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                    <input
                      type="text"
                      value={newZoneName}
                      onChange={(e) => setNewZoneName(e.target.value)}
                      placeholder="Nom zone (ex: Lomé Centre)"
                      className="sm:col-span-2 text-xs p-2 bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={newZoneFee}
                      onChange={(e) => setNewZoneFee(Number(e.target.value))}
                      placeholder="FCFA"
                      className="text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newZoneTime}
                        onChange={(e) => setNewZoneTime(e.target.value)}
                        placeholder="Délai (2h)"
                        className="flex-1 min-w-0 text-xs p-2 bg-white border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={handleAddDeliveryZone}
                        className="px-2.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 shrink-0"
                        title="Ajouter zone"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Business Hours (Ouvert / Fermé badge) */}
            <div id="settings-hours" className="space-y-4 pt-4 border-t border-slate-100 scroll-mt-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Horaires d’ouverture (heure de Lomé)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Affiche automatiquement un indicateur Ouvert / Fermé sur votre vitrine publique.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={settingBusinessHours.enabled}
                    onChange={(e) =>
                      setSettingBusinessHours((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                    className="w-4 h-4 text-[#0F5132] rounded"
                  />
                  <span>Activer</span>
                </label>
              </div>

              {settingBusinessHours.enabled && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {DAY_SHORT_LABELS.map(({ day, label }) => {
                      const active = settingBusinessHours.days.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setSettingBusinessHours((prev) => {
                              const exists = prev.days.includes(day);
                              if (exists && prev.days.length <= 1) return prev;
                              return {
                                ...prev,
                                days: exists
                                  ? prev.days.filter((d) => d !== day)
                                  : [...prev.days, day]
                              };
                            })
                          }
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F5132] text-white border-[#0F5132]'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-3 max-w-xs">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">Ouverture</label>
                      <input
                        type="time"
                        value={settingBusinessHours.openTime}
                        onChange={(e) =>
                          setSettingBusinessHours((prev) => ({ ...prev, openTime: e.target.value }))
                        }
                        className="w-full text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">Fermeture</label>
                      <input
                        type="time"
                        value={settingBusinessHours.closeTime}
                        onChange={(e) =>
                          setSettingBusinessHours((prev) => ({ ...prev, closeTime: e.target.value }))
                        }
                        className="w-full text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Free Delivery Threshold & Promo Codes */}
            <div id="settings-promos" className="space-y-4 pt-4 border-t border-slate-100 scroll-mt-6">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Promotions & livraison offerte
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Idéal pour convertir vos clients pendant vos lives TikTok et statuts WhatsApp.
                </p>
              </div>

              <div className="max-w-sm">
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Livraison gratuite dès un montant d’achat (FCFA — 0 pour désactiver)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={settingFreeDeliveryThreshold}
                  onChange={(e) => setSettingFreeDeliveryThreshold(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="Ex: 25000"
                  className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#0F5132]" />
                  <span>Codes promo actifs ({settingPromoCodes.length}/15)</span>
                </span>

                {settingPromoCodes.length > 0 && (
                  <div className="space-y-2">
                    {settingPromoCodes.map((promo) => (
                      <div
                        key={promo.code}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2 tabular-nums">
                          <span className="font-mono font-bold text-slate-900">{promo.code}</span>
                          <span aria-hidden="true" className="text-stone-300">·</span>
                          <span className="text-[#0F5132] font-semibold">
                            {promo.discountType === 'percent'
                              ? `-${promo.discountValue}%`
                              : `-${formatXOF(promo.discountValue)}`}
                          </span>
                          {promo.minOrderXOF && promo.minOrderXOF > 0 && (
                            <>
                              <span aria-hidden="true" className="text-stone-300">·</span>
                              <span className="text-slate-500">
                                dès {formatXOF(promo.minOrderXOF)}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSettingPromoCodes((prev) =>
                                prev.map((p) =>
                                  p.code === promo.code ? { ...p, isActive: !p.isActive } : p
                                )
                              )
                            }
                            className={`text-[11px] font-semibold px-2 py-1 rounded cursor-pointer ${
                              promo.isActive
                                ? 'bg-[#E9F5EE] text-[#0F5132]'
                                : 'bg-stone-100 text-stone-500'
                            }`}
                          >
                            {promo.isActive ? 'Actif' : 'Pause'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettingPromoCodes((prev) => prev.filter((p) => p.code !== promo.code))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            aria-label={`Supprimer ${promo.code}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                  <input
                    type="text"
                    value={newPromoCode}
                    onChange={(e) => setNewPromoCode(normalizePromoCode(e.target.value))}
                    placeholder="CODE (ex: LOME10)"
                    className="sm:col-span-3 text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono uppercase"
                  />
                  <select
                    value={newPromoType}
                    onChange={(e) => setNewPromoType(e.target.value as 'percent' | 'fixed')}
                    className="sm:col-span-2 text-xs p-2 bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="percent">% remise</option>
                    <option value="fixed">FCFA fixe</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={newPromoType === 'percent' ? 90 : 5000000}
                    value={newPromoValue}
                    onChange={(e) => setNewPromoValue(Math.max(1, Number(e.target.value) || 0))}
                    placeholder={newPromoType === 'percent' ? '10' : '2000'}
                    className="sm:col-span-2 text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={newPromoMinOrder}
                    onChange={(e) => setNewPromoMinOrder(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Min. FCFA (opt.)"
                    className="sm:col-span-3 text-xs p-2 bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const code = normalizePromoCode(newPromoCode);
                      if (!PROMO_CODE_REGEX.test(code)) {
                        showToast('Code promo invalide (3 à 20 lettres/chiffres, ex: LOME10).');
                        return;
                      }
                      if (settingPromoCodes.some((p) => p.code === code)) {
                        showToast(`Le code ${code} existe déjà.`);
                        return;
                      }
                      if (settingPromoCodes.length >= 15) {
                        showToast('Maximum 15 codes promo par boutique.');
                        return;
                      }
                      const cleanVal =
                        newPromoType === 'percent'
                          ? Math.min(90, Math.max(1, Math.round(newPromoValue)))
                          : Math.max(1, Math.round(newPromoValue));
                      setSettingPromoCodes((prev) => [
                        ...prev,
                        {
                          code,
                          discountType: newPromoType,
                          discountValue: cleanVal,
                          ...(newPromoMinOrder > 0 ? { minOrderXOF: Math.round(newPromoMinOrder) } : {}),
                          isActive: true
                        }
                      ]);
                      setNewPromoCode('');
                      setNewPromoMinOrder(0);
                      showToast(`Code ${code} ajouté — cliquez sur Enregistrer les modifications.`);
                    }}
                    className="sm:col-span-2 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajouter</span>
                  </button>
                </div>
              </div>
            </div>

            {settingsError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
                {settingsError}
              </div>
            )}

            <button
              type="submit"
              disabled={savingSettings || uploadingLogo || uploadingBanner}
              className="px-5 py-2.5 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl shadow-xs cursor-pointer transition-opacity"
            >
              {savingSettings
                ? 'Enregistrement en cours…'
                : uploadingLogo || uploadingBanner
                  ? 'Téléversement de l’image…'
                  : 'Enregistrer les modifications'}
            </button>
            </form>
          </div>
        )}

        {/* TAB 6: INTERACTIVE MERCHANT LEARNING HUB & FAQ */}
        {activeTab === 'faq' && (
          <div className="space-y-6">
            <LearnMinistoreSection
              store={store}
              maxProducts={effectiveSub.maxProducts}
              maxImagesPerProduct={effectiveSub.maxImagesPerProduct}
              planLabel={effectiveSub.plan.toUpperCase()}
              isPilotPaymentsDisabled={isPilotPaymentsDisabled}
              mode="full"
              onAction={handleTutorialAction}
            />
            <MerchantFaq
              store={store}
              storeProducts={storeProducts}
              publishedProductsCount={publishedProductsCount}
              maxProducts={effectiveSub.maxProducts}
              maxImagesPerProduct={effectiveSub.maxImagesPerProduct}
              planLabel={effectiveSub.plan.toUpperCase()}
              isPilotPaymentsDisabled={isPilotPaymentsDisabled}
              mode="full"
              initialCategory={faqInitialCategory}
              onAction={handleFaqAction}
            />
          </div>
        )}
      </div>

      {/* MODAL: ADD / EDIT PRODUCT */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setIsProductModalOpen(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 z-10 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingProduct ? 'Modifier l’article' : 'Ajouter un article au catalogue'}
              </h3>
              <button onClick={() => setIsProductModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProductSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nom de l’article *</label>
                <input
                  type="text"
                  required
                  value={prodTitle}
                  onChange={(e) => setProdTitle(e.target.value)}
                  placeholder="Ex: Robe Sirène en Pagne Wax Vlisco"
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Catégorie *</label>
                  <input
                    type="text"
                    required
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    placeholder="Ex: Robes"
                    className="w-full p-2.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Prix de vente (FCFA) *</label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Ancien prix barré (optionnel)</label>
                  <input
                    type="number"
                    min={0}
                    value={prodComparePrice}
                    onChange={(e) => setProdComparePrice(Number(e.target.value))}
                    placeholder="0"
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Tissu, coupe, matière, conseils d'entretien..."
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-semibold text-stone-700">
                    Photos de l’article ({prodImages.length} / {effectiveSub.maxImagesPerProduct} max)
                  </label>
                  <span className="text-[10px] text-stone-500">
                    Forfait {effectiveSub.plan.toUpperCase()}
                  </span>
                </div>

                {/* Upload & Add URL row */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newProdImageUrl}
                    onChange={(e) => setNewProdImageUrl(e.target.value)}
                    placeholder="Coller un lien image (https://...) puis + Ajouter"
                    className="flex-1 p-2.5 border border-stone-300 rounded-xl font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={handleAddProductImageUrl}
                    disabled={prodImages.length >= effectiveSub.maxImagesPerProduct || !newProdImageUrl.trim()}
                    className="px-3 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white text-xs font-semibold rounded-xl shrink-0 cursor-pointer"
                  >
                    + Lien
                  </button>
                  <label className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] text-xs font-semibold rounded-xl border border-emerald-200 transition-colors shrink-0 ${
                    prodImages.length >= effectiveSub.maxImagesPerProduct ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}>
                    <Upload className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span>{uploadingProductImg ? 'Envoi...' : 'Téléverser photo(s)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleUploadProductImage}
                      className="hidden"
                      disabled={uploadingProductImg || prodImages.length >= effectiveSub.maxImagesPerProduct}
                    />
                  </label>
                </div>

                {/* Multi-Image Thumbnails Gallery */}
                {prodImages.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {prodImages.map((img, idx) => (
                      <div
                        key={img.id || idx}
                        className={`relative rounded-xl overflow-hidden border-2 bg-[#F7F2E8] group ${
                          idx === 0 ? 'border-[#0F5132]' : 'border-stone-200'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={`Photo ${idx + 1}`}
                          onError={(e) => {
                            if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                              e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                            }
                          }}
                          className="w-full h-20 object-cover"
                        />
                        {idx === 0 ? (
                          <span className="absolute top-1 left-1 inline-flex items-center gap-0.5 text-[9px] font-bold bg-[#0F5132] text-white px-1.5 py-0.5 rounded">
                            <Star className="w-2.5 h-2.5 fill-[#EAB308] text-[#EAB308]" />
                            Principale
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetMainProductImage(idx)}
                            className="absolute top-1 left-1 text-[9px] font-bold bg-white/90 hover:bg-[#0F5132] hover:text-white text-stone-800 px-1.5 py-0.5 rounded shadow-2xs cursor-pointer"
                            title="Définir comme photo principale"
                          >
                            Principale
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveProductImage(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/90 hover:bg-rose-700 text-white flex items-center justify-center shadow-xs cursor-pointer"
                          aria-label="Supprimer cette photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Variantes Selector */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">Activer les variantes</span>
                    <p className="text-[11px] text-slate-500">Tailles, pointures, couleurs</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prodHasVariants}
                    onChange={(e) => setProdHasVariants(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                </div>

                {prodHasVariants && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Nom de l’option</label>
                      <input
                        type="text"
                        value={prodOptionName}
                        onChange={(e) => setProdOptionName(e.target.value)}
                        placeholder="Ex: Taille"
                        className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Valeurs (séparées par virgules)</label>
                      <input
                        type="text"
                        value={prodOptionValues}
                        onChange={(e) => setProdOptionValues(e.target.value)}
                        placeholder="S, M, L, XL"
                        className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Quantité totale en stock *</label>
                  <input
                    type="number"
                    min={0}
                    value={prodStock}
                    onChange={(e) => setProdStock(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>

                <label className="flex items-center gap-2 p-2.5 border border-slate-200 rounded-lg cursor-pointer mt-4 sm:mt-5">
                  <input
                    type="checkbox"
                    checked={prodIsPublished}
                    onChange={(e) => setProdIsPublished(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span className="font-semibold text-slate-800">Publier sur la vitrine</span>
                </label>
              </div>

              {productError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 font-medium">
                  {productError}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 text-stone-700 rounded-xl cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white font-semibold rounded-xl shadow-xs cursor-pointer"
                >
                  Enregistrer l’article
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE PRODUCT CONFIRMATION */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setDeletingProduct(null)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 z-10 border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Supprimer cet article ?</h3>
            <p className="text-xs text-slate-600">
              Voulez-vous supprimer définitivement <strong>{deletingProduct.title}</strong> de votre catalogue ?
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg font-medium"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  const targetId = deletingProduct.id;
                  try {
                    await deleteProduct(targetId);
                    setDeletingProduct(null);
                  } catch {
                    // Rollback & toast déjà gérés dans StoreContext
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REJECT ORDER REASON */}
      {rejectingOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setRejectingOrderId(null)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 z-10 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1">Refuser la commande</h3>
            <p className="text-xs text-slate-500 mb-3">Le client verra ce motif sur son suivi de commande.</p>
            <form onSubmit={handleConfirmRejection} className="space-y-4 text-xs">
              <textarea
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Ex: Article temporairement en rupture de stock..."
                className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectingOrderId(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg"
                >
                  Confirmer le refus
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CANCEL ORDER CONFIRMATION */}
      {cancellingOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setCancellingOrderId(null)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 z-10 border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Annuler la commande ?</h3>
            <p className="text-xs text-slate-600">
              Les quantités réservées pour cette commande seront immédiatement restituées dans votre stock disponible.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setCancellingOrderId(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg font-medium"
              >
                Garder
              </button>
              <button
                type="button"
                onClick={handleConfirmCancellation}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg"
              >
                Annuler la commande
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE NEW STORE */}
      {isNewStoreModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setIsNewStoreModalOpen(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 z-10 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-1">Créer une nouvelle boutique</h3>
            <p className="text-xs text-slate-500 mb-4">
              Chaque boutique possède son propre catalogue et son propre lien unique au Togo.
            </p>

            <form onSubmit={handleCreateStoreSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nom de la boutique *</label>
                <input
                  type="text"
                  required
                  value={newStoreName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewStoreName(val);
                    if (!newStoreSlugEdited) {
                      setNewStoreSlug(slugifyStoreName(val));
                    }
                  }}
                  placeholder="Ex: Lomé Wax Couture"
                  className="w-full p-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-[#0F5132]/25 focus:border-[#0F5132] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Adresse web unique *</label>
                <div className="flex items-stretch border border-stone-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-[#0F5132]/25 focus-within:border-[#0F5132]">
                  <span className="px-2.5 py-2.5 bg-stone-100 text-stone-500 font-mono text-[11px] border-r border-stone-200 select-none shrink-0">
                    /boutique/
                  </span>
                  <input
                    type="text"
                    required
                    value={newStoreSlug}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (isUrlLikeStoreSlug(raw)) {
                        setNewStoreError('Ne collez pas un lien WhatsApp ou web complet : saisissez uniquement un nom court (ex : lome-wax-couture).');
                        return;
                      }
                      setNewStoreError(null);
                      setNewStoreSlugEdited(raw.trim().length > 0);
                      setNewStoreSlug(raw.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 60));
                    }}
                    placeholder="lome-wax-couture"
                    className="flex-1 min-w-0 p-2.5 font-mono text-[11px] outline-none bg-white"
                  />
                </div>
                <p className="text-[10px] text-stone-500 mt-1">
                  Nom court sans lien complet (ne collez pas d’URL WhatsApp).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Secteur *</label>
                  <select
                    value={newStoreSector}
                    onChange={(e) => setNewStoreSector(e.target.value as any)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {SECTORS_LIST.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Ville *</label>
                  <select
                    value={newStoreCity}
                    onChange={(e) => {
                      const nextCity = e.target.value;
                      setNewStoreCity(nextCity);
                      if (nextCity === 'Lomé') {
                        if (!LOME_NEIGHBORHOODS.includes(newStoreNeighborhood as any)) {
                          setNewStoreNeighborhood(LOME_NEIGHBORHOODS[0]);
                        }
                      } else if (LOME_NEIGHBORHOODS.includes(newStoreNeighborhood as any)) {
                        setNewStoreNeighborhood('Centre-ville');
                      }
                    }}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {TOGO_CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {newStoreCity === 'Lomé' ? 'Quartier de Lomé *' : `Quartier / Secteur (${newStoreCity}) *`}
                </label>
                {newStoreCity === 'Lomé' ? (
                  <select
                    value={newStoreNeighborhood}
                    onChange={(e) => setNewStoreNeighborhood(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {LOME_NEIGHBORHOODS.map((q) => (
                      <option key={q} value={q}>{q}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={newStoreNeighborhood}
                    onChange={(e) => setNewStoreNeighborhood(e.target.value)}
                    placeholder={`Ex: Centre ${newStoreCity}`}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Numéro WhatsApp *</label>
                <input
                  type="tel"
                  required
                  value={newStoreWhatsapp}
                  onChange={(e) => setNewStoreWhatsapp(e.target.value)}
                  placeholder="+228 90 12 34 56"
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              {newStoreError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 font-medium">
                  {newStoreError}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewStoreModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 text-stone-700 rounded-xl cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creatingStore}
                  className="px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold rounded-xl shadow-xs cursor-pointer"
                >
                  {creatingStore ? 'Création…' : 'Créer la boutique'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Order Receipt Modal */}
      <OrderReceiptModal
        order={receiptOrder}
        store={store}
        onClose={() => setReceiptOrder(null)}
      />

      {/* QR Modal */}
      <QRModal
        store={store}
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
      />
    </div>
  );
};
