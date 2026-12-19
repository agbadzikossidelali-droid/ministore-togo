import React, { useState } from 'react';
import {
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Store as StoreIcon,
  Truck
} from 'lucide-react';
import { ProductGridSkeleton, StorePublicViewSkeleton } from '../components/PageSkeleton';
import { ProductCard } from '../components/ProductCard';
import { QRModal } from '../components/QRModal';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { resolveEffectiveSubscription } from '../lib/subscriptionUtils';
import {
  DEFAULT_STORE_BANNER_URL,
  DEMO_SHOWCASE_STORE_IDS,
  formatXOF,
  MINISTORE_LOGO_URL
} from '../lib/togoData';
import { applyClientSeoMeta } from '../lib/seoMeta';
import { buildProductSeoMeta, buildStoreSeoMeta } from '../lib/seoMetaBuilders';
import { openWhatsAppChat } from '../lib/whatsapp';

interface StorePublicViewProps {
  slug: string;
  initialProductId?: string;
}

export const StorePublicView: React.FC<StorePublicViewProps> = ({ slug, initialProductId }) => {
  const { firebaseUser, isAdmin, isFirebaseConnected } = useAuth();
  const { stores, products, reviews, navigateTo, serverNowOffsetMs, isStoreProductsLoading } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isHydratingStore, setIsHydratingStore] = useState(true);
  const [productLoadTimedOut, setProductLoadTimedOut] = useState(false);

  React.useEffect(() => {
    setIsHydratingStore(true);
    setProductLoadTimedOut(false);
    setSearchQuery('');
    setSelectedCategory('all');
    const storeTimer = setTimeout(() => setIsHydratingStore(false), 1800);
    const productTimer = setTimeout(() => setProductLoadTimedOut(true), 2400);
    return () => {
      clearTimeout(storeTimer);
      clearTimeout(productTimer);
    };
  }, [slug]);

  // Find store by slug (owners/admins can preview inactive stores with warning banner)
  const matchedStore = stores.find((s) => s.slug.toLowerCase() === slug.toLowerCase());
  const canPreviewInactive = Boolean(
    matchedStore && (isAdmin || (firebaseUser && matchedStore.ownerId === firebaseUser.uid))
  );
  const store = matchedStore && (matchedStore.isActive || canPreviewInactive) ? matchedStore : undefined;

  if (!store) {
    if (isHydratingStore && isFirebaseConnected) {
      return <StorePublicViewSkeleton />;
    }

    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center space-y-4">
        <div className="w-16 h-16 bg-[#F7F2E8] rounded-full flex items-center justify-center mx-auto text-stone-400">
          <StoreIcon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-stone-900">Boutique introuvable</h2>
        <p className="text-xs text-stone-500">
          L'adresse "/boutique/{slug}" ne correspond à aucune boutique active au Togo.
        </p>
        <button
          onClick={() => navigateTo({ type: 'home' })}
          className="px-4 py-2 bg-[#0F5132] text-white text-xs font-semibold rounded-xl hover:bg-[#0A3822] cursor-pointer"
        >
          Retour aux boutiques
        </button>
      </div>
    );
  }

  // Filter products belonging to this store
  const storeProducts = products.filter((p) => p.storeId === store.id && p.isPublished);

  // Extract unique categories
  const categories = Array.from(new Set(storeProducts.map((p) => p.category)));

  // Filtered products by search & category
  const filteredProducts = storeProducts.filter((p) => {
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const storeReviews = reviews.filter((r) => r.storeId === store.id && r.isPublished);
  const computedRatingAvg =
    storeReviews.length > 0
      ? storeReviews.reduce((sum, r) => sum + r.rating, 0) / storeReviews.length
      : store.metrics.ratingAvg;

  const handleContactWhatsApp = () => {
    if (!store.whatsappNumber) return;
    const msg = `Bonjour *${store.name}*, je visite votre boutique en ligne sur MINISTORE Togo et j'ai une question concernant vos articles.`;
    openWhatsAppChat(store.whatsappNumber, msg);
  };

  const handleCall = () => {
    if (store.callNumber) {
      window.location.href = `tel:${store.callNumber}`;
    }
  };

  const isDemoStore = DEMO_SHOWCASE_STORE_IDS.has(store.id);

  return (
    <div className="min-h-screen bg-[#FCFBF7] pb-20">
      {/* Store Banner */}
      <div className="relative h-44 sm:h-64 bg-[#0B291B] overflow-hidden">
        <img
          src={store.bannerUrl || DEFAULT_STORE_BANNER_URL}
          alt={store.name}
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(DEFAULT_STORE_BANNER_URL)) {
              e.currentTarget.src = DEFAULT_STORE_BANNER_URL;
            }
          }}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-stone-950/35 to-transparent" />

        {/* Back Link */}
        <button
          onClick={() => navigateTo({ type: 'home' })}
          className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 text-white text-xs backdrop-blur-md transition-colors cursor-pointer"
        >
          ← Découvrir les autres boutiques
        </button>

        {isDemoStore && (
          <span className="absolute top-4 right-4 z-10 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#EAB308] text-stone-950 shadow-xs">
            Vitrine démo
          </span>
        )}
      </div>

      {/* Store Profile Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 sm:-mt-20 relative z-20">
        {!store.isActive && (
          <div className="mb-3 p-3 bg-amber-100 border border-amber-300 rounded-xl text-xs text-amber-900 font-semibold flex items-center justify-between gap-2 shadow-xs">
            <span>
              Mode Aperçu : cette boutique est actuellement mise en pause (hors ligne) et n’est pas visible par les clients.
            </span>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'merchant_dashboard', tab: 'settings' })}
              className="px-3 py-1 bg-amber-900 text-white rounded-lg text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Réactiver
            </button>
          </div>
        )}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            {/* Store Avatar Logo */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#FDF4DE] border-2 border-white shadow-md overflow-hidden shrink-0">
              <img
                src={store.logoUrl || MINISTORE_LOGO_URL}
                alt={store.name}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith(MINISTORE_LOGO_URL)) {
                    e.currentTarget.src = MINISTORE_LOGO_URL;
                  }
                }}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Info */}
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h1 className="text-xl sm:text-2xl font-bold text-stone-900">{store.name}</h1>
                {(() => {
                  const eff = resolveEffectiveSubscription(
                    store.subscription,
                    Date.now() + serverNowOffsetMs,
                    store.createdAt
                  );
                  if (!eff.verifiedBadge) return null;
                  return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5132] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/80">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0F5132]" />
                      <span>{eff.plan === 'business' ? 'Certifiée Pro' : 'Vérifiée'}</span>
                    </span>
                  );
                })()}
              </div>

              {/* Location & Sector */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-2">
                <span className="flex items-center gap-1 font-medium text-stone-700">
                  <MapPin className="w-3.5 h-3.5 text-[#0F5132]" />
                  <span>{store.city} ({store.neighborhood})</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{store.sector}</span>
                <span aria-hidden="true">·</span>
                <div className="flex items-center gap-1 text-amber-600 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-500" />
                  <span>{computedRatingAvg.toFixed(1)}</span>
                  <span className="text-stone-400">({storeReviews.length} avis)</span>
                </div>
              </div>

              <p className="text-xs text-stone-600 max-w-xl line-clamp-2">
                {store.description}
              </p>
            </div>
          </div>

          {/* Quick Contact & Sharing CTAs */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {store.whatsappNumber && (
              <button
                onClick={handleContactWhatsApp}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </button>
            )}

            {store.callNumber && (
              <button
                onClick={handleCall}
                className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                title="Appeler le commerçant"
              >
                <Phone className="w-4 h-4 text-slate-600" />
                <span className="hidden sm:inline">Appeler</span>
              </button>
            )}

            <button
              onClick={() => setIsQRModalOpen(true)}
              className="px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Afficher le QR Code de la boutique"
            >
              <QrCode className="w-4 h-4 text-[#0F5132]" />
              <span className="hidden sm:inline">QR Code</span>
            </button>
          </div>
        </div>

        {/* Delivery Terms Alert */}
        <div className="mt-4 p-3 bg-[#FDF4DE] border border-amber-200/80 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-stone-900">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#0F5132] shrink-0" />
            <span>
              {store.deliverySettings.homeDeliveryEnabled !== false ? (
                <>
                  <strong>Livraison au Togo :</strong> {store.deliverySettings.zones[0]?.name || 'Lomé'} à partir de{' '}
                  {formatXOF(store.deliverySettings.zones[0]?.feeXOF ?? 1000)}
                </>
              ) : (
                <strong>Livraison à domicile désactivée</strong>
              )}
              {store.deliverySettings.pickupEnabled !== false && (
                <> · Retrait gratuit en magasin ({store.neighborhood})</>
              )}
            </span>
          </div>
          <span className="text-[11px] text-[#0F5132] font-semibold">
            Paiement direct à la livraison ou Flooz/Mixx
          </span>
        </div>
      </div>

      {/* Main Catalog Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* Search & Categories Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-6">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#0F5132] text-white shadow-xs'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-[#F7F2E8]'
              }`}
            >
              Tout le catalogue ({storeProducts.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#0F5132] text-white shadow-xs'
                    : 'bg-white text-stone-700 border border-stone-200 hover:bg-[#F7F2E8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un article..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#0F5132] shadow-2xs"
            />
          </div>
        </div>

        {/* Product Grid (2 columns on mobile Android, 4 on desktop) */}
        {storeProducts.length === 0 && !productLoadTimedOut && isStoreProductsLoading(store.id) ? (
          <ProductGridSkeleton count={8} />
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-xl border border-stone-200 p-12 text-center">
            <p className="text-sm font-semibold text-stone-800 mb-1">Aucun produit trouvé</p>
            <p className="text-xs text-stone-500 mb-4">
              Aucun article ne correspond à votre recherche ou catégorie dans cette boutique.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="px-4 py-2 text-xs font-semibold text-[#0F5132] bg-emerald-50 rounded-xl hover:bg-emerald-100 cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeWhatsappNumber={store.whatsappNumber}
                storeName={store.name}
                storeSlug={store.slug}
                autoOpen={Boolean(initialProductId && initialProductId === product.id)}
                onQuickViewChange={(isOpen) => {
                  if (typeof window === 'undefined') return;
                  const targetPath = isOpen
                    ? `/boutique/${encodeURIComponent(store.slug)}/produit/${encodeURIComponent(product.id)}`
                    : `/boutique/${encodeURIComponent(store.slug)}`;
                  if (window.location.pathname !== targetPath) {
                    window.history.replaceState(
                      isOpen
                        ? { type: 'store_public', slug: store.slug, productId: product.id }
                        : { type: 'store_public', slug: store.slug },
                      '',
                      targetPath
                    );
                  }
                  if (store.isActive) {
                    applyClientSeoMeta(
                      isOpen
                        ? buildProductSeoMeta(product, store, window.location.origin)
                        : buildStoreSeoMeta(store, window.location.origin)
                    );
                  }
                }}
              />
            ))}
          </div>
        )}

        {/* Verified Reviews Section */}
        {storeReviews.length > 0 && (
          <div className="mt-16 bg-white rounded-2xl p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Avis vérifiés de clients ({storeReviews.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Avis déposés après livraison ou retrait effectif
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-amber-50 text-amber-800 font-bold px-3 py-1 rounded-lg text-sm">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>{computedRatingAvg.toFixed(1)} / 5</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {storeReviews.map((rev) => (
                <div key={rev.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/60">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900">{rev.customerName}</span>
                    <div className="flex items-center text-amber-500">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-400' : 'text-slate-300'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed italic">
                    "{rev.comment}"
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MINISTORE Togo Platform Badge */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4 text-center">
        <button
          onClick={() => navigateTo({ type: 'home' })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-[#F7F2E8] border border-stone-200 text-stone-700 text-xs font-medium shadow-2xs hover:shadow-xs transition-all group cursor-pointer"
        >
          <img src={MINISTORE_LOGO_URL} alt="MINISTORE Togo" className="w-5 h-5 object-contain rounded group-hover:scale-105 transition-transform" />
          <span>Boutique certifiée propulsée par <strong className="text-[#0F5132]">MINISTORE Togo</strong></span>
        </button>
      </div>

      {/* QR Code Modal */}
      <QRModal
        store={store}
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
      />
    </div>
  );
};
