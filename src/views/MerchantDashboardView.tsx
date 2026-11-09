import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  Filter,
  Image as ImageIcon,
  Layers,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  QrCode,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store as StoreIcon,
  Trash2,
  Truck,
  Upload,
  X,
  XCircle,
  Zap
} from 'lucide-react';
import { QRModal } from '../components/QRModal';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { MINISTORE_PAYMENT_CONFIG } from '../config/paymentConfig';
import { uploadImageToFirebase } from '../lib/storageUpload';
import {
  formatXOF,
  LOME_NEIGHBORHOODS,
  MOBILE_MONEY_CONFIG,
  PRICING_PLANS,
  SECTORS_LIST,
  TOGO_CITIES,
  validateTogolesePhone,
  MINISTORE_LOGO_URL
} from '../lib/togoData';
import {
  OrderStatus,
  PaymentProvider,
  Product,
  ProductOption,
  ProductVariant,
  Store,
  StoreSector
} from '../types';

interface MerchantDashboardViewProps {
  initialTab?: 'overview' | 'products' | 'orders' | 'subscription' | 'settings';
}

export const MerchantDashboardView: React.FC<MerchantDashboardViewProps> = ({ initialTab = 'overview' }) => {
  const { currentUser } = useAuth();
  const {
    activeMerchantStore,
    stores,
    setActiveMerchantStoreId,
    products,
    orders,
    payments,
    saveStore,
    saveProduct,
    deleteProduct,
    updateOrderStatus,
    submitPaymentProof,
    navigateTo,
    showToast
  } = useStore();

  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'orders' | 'subscription' | 'settings'>(initialTab);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMoovNumber, setCopiedMoovNumber] = useState(false);
  const [copiedYasNumber, setCopiedYasNumber] = useState(false);

  const handleCopyPaymentNumber = (phoneToCopy: string, operator: 'moov' | 'yas') => {
    navigator.clipboard.writeText(phoneToCopy);
    if (operator === 'moov') {
      setCopiedMoovNumber(true);
      setTimeout(() => setCopiedMoovNumber(false), 3000);
    } else {
      setCopiedYasNumber(true);
      setTimeout(() => setCopiedYasNumber(false), 3000);
    }
    showToast(`Numéro ${phoneToCopy} copié dans le presse-papier !`);
  };

  // Modal: New Store
  const [isNewStoreModalOpen, setIsNewStoreModalOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreSlug, setNewStoreSlug] = useState('');
  const [newStoreSector, setNewStoreSector] = useState<StoreSector>('vetements');
  const [newStoreCity, setNewStoreCity] = useState('Lomé');
  const [newStoreNeighborhood, setNewStoreNeighborhood] = useState<string>(LOME_NEIGHBORHOODS[0]);
  const [newStoreWhatsapp, setNewStoreWhatsapp] = useState('+228 ');

  // Modal: Add / Edit Product
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState<number>(0);
  const [prodComparePrice, setProdComparePrice] = useState<number>(0);
  const [prodStock, setProdStock] = useState<number>(10);
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodHasVariants, setProdHasVariants] = useState(false);
  const [prodOptionName, setProdOptionName] = useState('Taille');
  const [prodOptionValues, setProdOptionValues] = useState('S, M, L, XL');
  const [productError, setProductError] = useState<string | null>(null);

  // Orders Tab Filter
  const [orderFilter, setOrderFilter] = useState<OrderStatus | 'all'>('all');
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Subscription Payment Form
  const [subPlan, setSubPlan] = useState<'starter' | 'business'>('starter');
  const [subPeriod, setSubPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [subProvider, setSubProvider] = useState<PaymentProvider>('moov_flooz');
  const [subSenderPhone, setSubSenderPhone] = useState(currentUser?.phoneNumber || '+228 99 ');
  const [subRef, setSubRef] = useState('');
  const [subProofUrl, setSubProofUrl] = useState('https://images.unsplash.com/photo-1556742049-0a67e5572293?w=600&q=80');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [uploadingProductImg, setUploadingProductImg] = useState(false);

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const url = await uploadImageToFirebase(file, 'subscription_proofs', 'receipt');
      setSubProofUrl(url);
      showToast('✓ Reçu téléversé avec succès dans Firebase Storage !');
    } catch {
      showToast('Erreur lors du téléversement du reçu');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleUploadProductImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProductImg(true);
    try {
      const url = await uploadImageToFirebase(file, `stores/${activeMerchantStore?.id || 'store'}/products`, 'prod');
      setProdImageUrl(url);
      showToast('✓ Photo téléversée dans Firebase Storage !');
    } catch {
      showToast('Erreur lors du téléversement de la photo');
    } finally {
      setUploadingProductImg(false);
    }
  };

  // Filter stores of current user
  const userStores = stores.filter((s) => s.ownerId === currentUser?.uid || currentUser?.role === 'admin');
  const store = activeMerchantStore || userStores[0] || stores[0];

  const storeProducts = products.filter((p) => p.storeId === store?.id);
  const storeOrders = orders.filter((o) => o.storeId === store?.id);
  const storePayments = payments.filter((p) => p.storeId === store?.id);

  // Orders filtered
  const filteredOrders = orderFilter === 'all'
    ? storeOrders
    : storeOrders.filter((o) => o.status === orderFilter);

  // Revenue & Metrics
  const pendingOrdersCount = storeOrders.filter((o) => o.status === 'pending').length;
  const confirmedOrdersCount = storeOrders.filter((o) => o.status === 'confirmed' || o.status === 'preparing').length;

  const handleCopyStoreLink = () => {
    if (!store) return;
    const url = `${window.location.origin}/boutique/${store.slug}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 3000);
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
    setProdImageUrl('https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80');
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
    setProdImageUrl(prod.images[0]?.url || '');
    setProdHasVariants(prod.hasVariants);
    if (prod.options && prod.options.length > 0) {
      setProdOptionName(prod.options[0].name);
      setProdOptionValues(prod.options[0].values.join(', '));
    }
    setProductError(null);
    setIsProductModalOpen(true);
  };

  // Save product handler
  const handleSaveProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    if (!prodTitle.trim() || prodPrice <= 0) {
      setProductError('Veuillez spécifier un nom d’article et un prix valide en FCFA.');
      return;
    }

    // Build variants if enabled
    let options: ProductOption[] = [];
    let variants: ProductVariant[] = [];

    if (prodHasVariants && prodOptionValues.trim()) {
      const valuesArray = prodOptionValues.split(',').map((v) => v.trim()).filter(Boolean);
      options = [{ name: prodOptionName.trim(), values: valuesArray }];
      variants = valuesArray.map((val, idx) => ({
        id: `var_${idx}_${val.toLowerCase().replace(/\s+/g, '_')}`,
        combination: { [prodOptionName.trim()]: val },
        stockQuantity: Math.max(1, Math.floor(prodStock / (valuesArray.length || 1))),
        reservedQuantity: 0,
        priceXOF: prodPrice
      }));
    }

    try {
      saveProduct({
        id: editingProduct?.id,
        storeId: store.id,
        title: prodTitle.trim(),
        description: prodDesc.trim(),
        category: prodCategory.trim() || 'Général',
        priceXOF: prodPrice,
        compareAtPriceXOF: prodComparePrice > 0 ? prodComparePrice : undefined,
        images: [{ id: 'img_1', url: prodImageUrl.trim() || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80', isMain: true }],
        hasVariants: prodHasVariants && variants.length > 0,
        options,
        variants,
        stockQuantity: prodStock,
        reservedQuantity: editingProduct?.reservedQuantity || 0,
        lowStockThreshold: 2,
        isPublished: true
      });
      setIsProductModalOpen(false);
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement');
    }
  };

  // Create New Store Handler
  const handleCreateStoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim() || !newStoreSlug.trim()) return;

    try {
      const created = saveStore({
        name: newStoreName.trim(),
        slug: newStoreSlug.trim(),
        sector: newStoreSector,
        city: newStoreCity,
        neighborhood: newStoreNeighborhood,
        whatsappNumber: newStoreWhatsapp.trim(),
        ownerId: currentUser?.uid || 'merchant_delali',
        ownerEmail: currentUser?.email || ''
      });

      setActiveMerchantStoreId(created.id);
      setIsNewStoreModalOpen(false);
      setNewStoreName('');
      setNewStoreSlug('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur lors de la création');
    }
  };

  // Handle Subscription Flooz / Mixx submission
  const handleSubmitSubPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !subRef.trim()) return;

    const amount = subPlan === 'starter'
      ? (subPeriod === 'monthly' ? 1500 : 15000)
      : (subPeriod === 'monthly' ? 3000 : 30000);

    submitPaymentProof({
      storeId: store.id,
      merchantId: currentUser?.uid || 'merchant_delali',
      merchantEmail: currentUser?.email || '',
      plan: subPlan,
      period: subPeriod,
      amountXOF: amount,
      provider: subProvider,
      senderPhoneNumber: subSenderPhone.trim(),
      transactionReference: subRef.trim(),
      screenshotProofUrl: subProofUrl
    });

    setSubRef('');
  };

  if (!store) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-slate-500">Aucune boutique disponible.</p>
      </div>
    );
  }

  const isLimitReached = storeProducts.length >= store.subscription.maxProducts;

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Merchant Hub Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          {/* Platform Identity Bar */}
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <img
                src={MINISTORE_LOGO_URL}
                alt="Logo MINISTORE Togo"
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain rounded-lg shadow-2xs shrink-0"
              />
              <span className="text-xs font-extrabold text-slate-900 tracking-tight">MINISTORE <span className="text-blue-600 font-bold">Togo</span></span>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-600 font-medium">Espace Vendeur & Gestion</span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Plateforme E-commerce Togo
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-blue-600 text-white font-extrabold flex items-center justify-center text-xl shadow-xs shrink-0">
                {store.name.charAt(0)}
              </div>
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
                    store.subscription.plan === 'business'
                      ? 'bg-amber-100 text-amber-800'
                      : store.subscription.plan === 'starter'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    Plan {store.subscription.plan} {store.subscription.status === 'trial' ? '(Pilote 30j)' : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                  <span>/boutique/{store.slug}</span>
                  <span aria-hidden="true">·</span>
                  <span>{store.city} ({store.neighborhood})</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700 font-semibold">
                    {storeProducts.length} / {store.subscription.maxProducts} produits
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyStoreLink}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                <span>{copiedLink ? 'Lien copié' : 'Copier lien'}</span>
              </button>

              <button
                onClick={() => setIsQRModalOpen(true)}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <QrCode className="w-4 h-4 text-blue-600" />
                <span>QR Code</span>
              </button>

              <button
                onClick={() => navigateTo({ type: 'store_public', slug: store.slug })}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>Voir ma vitrine</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </button>

              <button
                onClick={() => setIsNewStoreModalOpen(true)}
                className="px-3 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors"
              >
                <Plus className="w-4 h-4 text-blue-600" />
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
              { id: 'settings', label: 'Paramètres', icon: Settings }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 whitespace-nowrap transition-colors ${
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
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
                <p className="text-xs text-slate-500 font-medium">Articles au catalogue</p>
                <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                  {storeProducts.length} <span className="text-xs text-slate-400">/ {store.subscription.maxProducts}</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">Forfait {store.subscription.plan}</p>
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

            {/* Banner: Pending Orders Alert */}
            {pendingOrdersCount > 0 && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-blue-950">
                      Vous avez {pendingOrdersCount} commande{pendingOrdersCount > 1 ? 's' : ''} en attente !
                    </h4>
                    <p className="text-xs text-blue-700">
                      Confirmez-les rapidement pour réserver le stock et rassurer vos acheteurs togolais.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setActiveTab('orders');
                    setOrderFilter('pending');
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shrink-0 shadow-xs"
                >
                  Gérer les commandes
                </button>
              </div>
            )}

            {/* Quick Share Widget */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider text-slate-400">
                Partager ma boutique sur WhatsApp & Réseaux
              </h3>
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/boutique/${store.slug}`}
                  className="w-full text-xs font-mono font-medium px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                />
                <button
                  onClick={handleCopyStoreLink}
                  className="w-full sm:w-auto px-4 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 shrink-0 flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedLink ? 'Copié !' : 'Copier'}</span>
                </button>
                <button
                  onClick={() => setIsQRModalOpen(true)}
                  className="w-full sm:w-auto px-4 py-2.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 shrink-0 flex items-center justify-center gap-1.5"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Télécharger QR Code</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCTS & CATALOG */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Catalogue des produits</h3>
                <p className="text-xs text-slate-500">
                  {storeProducts.length} articles publiés sur un maximum de {store.subscription.maxProducts} autorisés par votre forfait.
                </p>
              </div>

              <button
                onClick={handleOpenAddProduct}
                disabled={isLimitReached}
                className={`px-4 py-2.5 text-xs font-semibold rounded-lg flex items-center gap-2 shadow-xs transition-colors ${
                  isLimitReached
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un produit</span>
              </button>
            </div>

            {/* Limit Reached Warning */}
            {isLimitReached && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5 text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>
                    Vous avez atteint le plafond de <strong>{store.subscription.maxProducts} produits</strong> de l'offre {store.subscription.plan.toUpperCase()}.
                    Passez à l'offre Starter ou Business pour publier jusqu'à 1 000 articles.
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

            {/* Products Table */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="divide-y divide-slate-100">
                {storeProducts.map((p) => {
                  const mainImg = p.images[0]?.url;
                  return (
                    <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3.5">
                        <img
                          src={mainImg}
                          alt={p.title}
                          className="w-14 h-14 object-cover rounded-lg bg-slate-100 shrink-0"
                        />
                        <div>
                          <h4 className="text-xs sm:text-sm font-semibold text-slate-900 line-clamp-1">{p.title}</h4>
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

                      {/* Actions */}
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          onClick={() => handleOpenEditProduct(p)}
                          className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Modifier"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Supprimer définitivement "${p.title}" ?`)) {
                              deleteProduct(p.id);
                            }
                          }}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ORDERS & TRANSACTIONAL STOCKS */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {/* Filter Pills */}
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

            {/* Orders List */}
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
                  return (
                    <div
                      key={ord.id}
                      className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-mono font-bold text-slate-900">
                            #{ord.orderCode}
                          </span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                            ord.status === 'confirmed' || ord.status === 'preparing'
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

                        {/* Customer Coordinates */}
                        <div className="text-xs text-slate-600">
                          <strong>{ord.customerInfo.fullName}</strong> ({ord.customerInfo.phone}) ·{' '}
                          {ord.deliveryMode === 'delivery'
                            ? `Livraison à ${ord.customerInfo.city} (${ord.customerInfo.neighborhood})`
                            : 'Retrait sur place'}
                        </div>

                        {/* Items details */}
                        <div className="text-xs text-slate-500">
                          {ord.items.map((i) => `${i.quantity}x ${i.title}${i.variantLabel ? ` (${i.variantLabel})` : ''}`).join(', ')}
                        </div>

                        {ord.stockReserved && (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                            <span>Stock réservé automatiquement</span>
                          </div>
                        )}
                      </div>

                      {/* Financial Total & State Transitions */}
                      <div className="flex flex-col md:items-end gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                        <span className="text-base font-mono font-bold text-slate-900 tabular-nums">
                          {formatXOF(ord.totalXOF)}
                        </span>

                        {/* Actions according to state */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.status === 'pending' && (
                            <>
                              <button
                                onClick={() => updateOrderStatus(ord.id, 'confirmed')}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
                              >
                                Confirmer (Réserver stock)
                              </button>
                              <button
                                onClick={() => {
                                  const reason = prompt('Motif du refus de la commande :') || 'Rupture ou indisponibilité';
                                  updateOrderStatus(ord.id, 'rejected', reason);
                                }}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-xs font-semibold rounded-lg"
                              >
                                Refuser
                              </button>
                            </>
                          )}

                          {ord.status === 'confirmed' && (
                            <button
                              onClick={() => updateOrderStatus(ord.id, 'preparing')}
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
                            >
                              Marquer en préparation
                            </button>
                          )}

                          {ord.status === 'preparing' && (
                            <button
                              onClick={() => updateOrderStatus(ord.id, 'ready')}
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
                            >
                              Prête pour expédition
                            </button>
                          )}

                          {ord.status === 'ready' && (
                            <button
                              onClick={() => updateOrderStatus(ord.id, ord.deliveryMode === 'delivery' ? 'delivered' : 'picked_up')}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs"
                            >
                              Valider livraison (Vente terminée)
                            </button>
                          )}

                          {(ord.status === 'confirmed' || ord.status === 'preparing') && (
                            <button
                              onClick={() => {
                                if (confirm('Annuler cette commande ? Les stocks réservés seront automatiquement réapprovisionnés.')) {
                                  updateOrderStatus(ord.id, 'cancelled', 'Annulé par le commerçant');
                                }
                              }}
                              className="px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg"
                            >
                              Annuler
                            </button>
                          )}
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
            {/* Current Active Plan Card */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  Votre abonnement actuel
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  Forfait {store.subscription.plan.toUpperCase()} {store.subscription.status === 'trial' ? '— Pilote Gratuit 30 Jours' : ''}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Capacité : jusqu'à {store.subscription.maxProducts} produits publiés · 0% de commission sur vos ventes.
                </p>
                {store.subscription.currentPeriodEnd && (
                  <p className="text-xs text-slate-600 font-mono mt-2">
                    Date de renouvellement : {new Date(store.subscription.currentPeriodEnd).toLocaleDateString('fr-TG', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                )}
              </div>

              <div className="text-right">
                <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                  {formatXOF(store.subscription.monthlyPriceXOF)}
                </span>
                <span className="text-xs text-slate-500"> / mois</span>
              </div>
            </div>

            {/* Flooz & Mixx Payment Submission Form */}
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
                    <option value="starter">Starter (jusqu'à 50 produits)</option>
                    <option value="business">Business Pro (jusqu'à 1 000 produits)</option>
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

              {/* Montant exact à payer et numéro destinataire mis en évidence */}
              <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    Montant exact à transférer
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-extrabold font-mono text-blue-900 tabular-nums">
                      {formatXOF(
                        subPlan === 'starter'
                          ? (subPeriod === 'monthly' ? 1500 : 15000)
                          : (subPeriod === 'monthly' ? 3000 : 30000)
                      )}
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
                      <p>4. Montant : <strong>{formatXOF(subPlan === 'starter' ? (subPeriod === 'monthly' ? 1500 : 15000) : (subPeriod === 'monthly' ? 3000 : 30000))}</strong></p>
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
                      <p>4. Montant : <strong>{formatXOF(subPlan === 'starter' ? (subPeriod === 'monthly' ? 1500 : 15000) : (subPeriod === 'monthly' ? 3000 : 30000))}</strong></p>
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
                    Capture d'écran du SMS de confirmation (Firebase Storage / Lien)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={subProofUrl}
                      onChange={(e) => setSubProofUrl(e.target.value)}
                      placeholder="https://..."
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
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Téléversez le reçu vers Firebase Storage ou collez un lien. Permet au Super-Admin de vérifier instantanément.
                  </p>
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Vérification manuelle :</strong> Votre abonnement sera activé par l'administrateur MINISTORE
                    après vérification de la réception effective sur le compte Flooz (<strong>97965138</strong>) ou Mixx (<strong>71561850</strong>).
                  </span>
                </div>

                <button
                  type="submit"
                  className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center justify-center gap-2 w-full sm:w-auto"
                >
                  <Upload className="w-4 h-4" />
                  <span>Soumettre ma preuve de paiement pour validation</span>
                </button>
              </form>
            </div>

            {/* Payment Submissions History */}
            {storePayments.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Historique de vos paiements Flooz & Mixx
                </h4>
                <div className="divide-y divide-slate-100">
                  {storePayments.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between text-xs">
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
                      </div>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatXOF(p.amountXOF)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: STORE SETTINGS */}
        {activeTab === 'settings' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-3xl space-y-6">
            <h3 className="text-base font-bold text-slate-900">Paramètres de la boutique</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Numéro WhatsApp de réception des commandes *
                </label>
                <input
                  type="tel"
                  defaultValue={store.whatsappNumber}
                  className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Numéro d’appel direct
                </label>
                <input
                  type="tel"
                  defaultValue={store.callNumber}
                  className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Votre numéro Flooz (pour recevoir les paiements des clients)
                </label>
                <input
                  type="tel"
                  defaultValue={store.floozNumber || '+228 '}
                  placeholder="+228 99 XX XX XX"
                  className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Votre numéro Mixx (pour recevoir les paiements des clients)
                </label>
                <input
                  type="tel"
                  defaultValue={store.mixxNumber || '+228 '}
                  placeholder="+228 90 XX XX XX"
                  className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Adresse de retrait en boutique (Click & Collect)
              </label>
              <input
                type="text"
                defaultValue={store.deliverySettings.pickupAddress}
                className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <button
              onClick={() => showToast('Paramètres de la boutique enregistrés.')}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
            >
              Enregistrer les modifications
            </button>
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Catégorie *</label>
                  <input
                    type="text"
                    required
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    placeholder="Ex: Robes, Chaussures..."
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
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Photo de l'article (Firebase Storage / Lien)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={prodImageUrl}
                    onChange={(e) => setProdImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 p-2.5 border border-slate-300 rounded-lg font-mono text-[11px]"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 cursor-pointer transition-colors shrink-0">
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    <span>{uploadingProductImg ? 'Envoi...' : 'Téléverser photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadProductImage}
                      className="hidden"
                      disabled={uploadingProductImg}
                    />
                  </label>
                </div>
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

              {productError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 font-medium">
                  {productError}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs"
                >
                  Enregistrer l’article
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE NEW STORE */}
      {isNewStoreModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setIsNewStoreModalOpen(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 z-10 border border-slate-200">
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
                    setNewStoreName(e.target.value);
                    if (!newStoreSlug) {
                      setNewStoreSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-'));
                    }
                  }}
                  placeholder="Ex: Lomé Wax Couture"
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Identifiant URL unique (/boutique/:slug) *</label>
                <input
                  type="text"
                  required
                  value={newStoreSlug}
                  onChange={(e) => setNewStoreSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="lome-wax-couture"
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-[11px]"
                />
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
                    onChange={(e) => setNewStoreCity(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {TOGO_CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Quartier (Lomé / local) *</label>
                <select
                  value={newStoreNeighborhood}
                  onChange={(e) => setNewStoreNeighborhood(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                >
                  {LOME_NEIGHBORHOODS.map((q) => (
                    <option key={q} value={q}>{q}</option>
                  ))}
                </select>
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

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewStoreModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs"
                >
                  Créer la boutique
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR Modal */}
      <QRModal
        store={store}
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
      />
    </div>
  );
};
