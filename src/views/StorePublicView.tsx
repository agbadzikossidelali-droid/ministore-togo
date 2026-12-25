import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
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
import { validateSafeSocialUrl } from '../config/seoDiagnostic';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { resolveStoreOpenStatus } from '../lib/businessHours';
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
  const { firebaseUser, isAdmin, isMerchant, isFirebaseConnected, openAuthModal } = useAuth();
  const { stores, products, reviews, navigateTo, serverNowOffsetMs, isStoreProductsLoading, showToast } = useStore();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [copiedStoreLink, setCopiedStoreLink] = useState(false);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isHydratingStore, setIsHydratingStore] = useState(true);
  const [productLoadTimedOut, setProductLoadTimedOut] = useState(false);

  React.useEffect(() => {
    setIsHydratingStore(true);
    setProductLoadTimedOut(false);
    setSearchQuery('');
    setSelectedCategory('all');
    setSortBy('newest');
    setOnlyInStock(false);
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
        <h2 className="text-xl font-bold text-stone-900">{t.storePublic.notFoundTitle}</h2>
        <p className="text-xs text-stone-500">
          {t.storePublic.notFoundPrefix}{slug}{t.storePublic.notFoundSuffix}
        </p>
        <button
          onClick={() => navigateTo({ type: 'home' })}
          className="px-4 py-2 bg-[#0F5132] text-white text-xs font-semibold rounded-xl hover:bg-[#0A3822] cursor-pointer"
        >
          {t.storePublic.backToStores}
        </button>
      </div>
    );
  }

  // Filter products belonging to this store
  const storeProducts = products.filter((p) => p.storeId === store.id && p.isPublished);

  // Extract unique categories
  const categories = Array.from(new Set(storeProducts.map((p) => p.category)));

  // Filtered & sorted products by search, category, stock availability, and sort order
  const filteredProducts = storeProducts
    .filter((p) => {
      const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const totalStock =
        p.hasVariants && p.variants && p.variants.length > 0
          ? p.variants.reduce((sum, v) => sum + Math.max(0, v.stockQuantity || 0), 0)
          : Math.max(0, p.stockQuantity || 0);
      const matchesStock = !onlyInStock || totalStock > 0;
      return matchesCategory && matchesSearch && matchesStock;
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === 'price_asc') return a.priceXOF - b.priceXOF;
      if (sortBy === 'price_desc') return b.priceXOF - a.priceXOF;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const storeReviews = reviews.filter((r) => r.storeId === store.id && r.isPublished);
  const computedRatingAvg =
    storeReviews.length > 0
      ? storeReviews.reduce((sum, r) => sum + r.rating, 0) / storeReviews.length
      : store.metrics.ratingAvg;

  const validatedSocials: Array<{ key: 'facebook' | 'instagram' | 'tiktok'; label: string; url: string }> = [
    { key: 'tiktok' as const, label: 'TikTok', raw: store.socialLinks?.tiktok || '' },
    { key: 'instagram' as const, label: 'Instagram', raw: store.socialLinks?.instagram || '' },
    { key: 'facebook' as const, label: 'Facebook', raw: store.socialLinks?.facebook || '' }
  ]
    .map((item) => {
      const safe = item.raw ? validateSafeSocialUrl(item.key, item.raw) : '';
      return safe ? { key: item.key, label: item.label, url: safe } : null;
    })
    .filter((item): item is { key: 'facebook' | 'instagram' | 'tiktok'; label: string; url: string } => Boolean(item));

  const handleShareStore = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/boutique/${encodeURIComponent(store.slug)}`
        : `https://ministore-togo.ai.studio/boutique/${encodeURIComponent(store.slug)}`;
    const shareTitle = `${store.name} — Boutique en ligne sur MINISTORE Togo`;
    const shareText = `Découvrez le catalogue de ${store.name} (${store.city}) et commandez directement sur WhatsApp.`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch {
        // User cancelled or Web Share unavailable; fall back to clipboard copy
      }
    }

    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedStoreLink(true);
      showToast(t.storePublic.shareLinkCopied);
      window.setTimeout(() => setCopiedStoreLink(false), 2500);
    } catch {
      showToast(t.storePublic.copyFailed);
    }
  };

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
          {t.storePublic.backOtherStores}
        </button>

        {isDemoStore && (
          <span className="absolute top-4 right-4 z-10 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#EAB308] text-stone-950 shadow-xs">
            {t.storePublic.demoShowcase}
          </span>
        )}
      </div>

      {/* Store Profile Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 sm:-mt-20 relative z-20">
        {!store.isActive && (
          <div className="mb-3 p-3 bg-amber-100 border border-amber-300 rounded-xl text-xs text-amber-900 font-semibold flex items-center justify-between gap-2 shadow-xs">
            <span>
              {t.storePublic.inactivePreviewNotice}
            </span>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'merchant_dashboard', tab: 'settings' })}
              className="px-3 py-1 bg-amber-900 text-white rounded-lg text-[11px] font-bold shrink-0 cursor-pointer"
            >
              {t.storePublic.reactivateBtn}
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
                      <span>{eff.plan === 'business' ? t.storePublic.verifiedPro : t.storePublic.verified}</span>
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
                <span>{t.sectors[store.sector] || store.sector}</span>
                <span aria-hidden="true">·</span>
                <div className="flex items-center gap-1 text-amber-600 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-500" />
                  <span>{computedRatingAvg.toFixed(1)}</span>
                  <span className="text-stone-400">({storeReviews.length} {t.storePublic.reviewsWord})</span>
                </div>
                {(() => {
                  const openStatus = resolveStoreOpenStatus(store.businessHours, Date.now() + serverNowOffsetMs);
                  if (!openStatus.hasSchedule) return null;
                  return (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          openStatus.isOpen ? 'text-[#0F5132]' : 'text-rose-700'
                        }`}
                        title={openStatus.scheduleSummary}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{openStatus.isOpen ? t.storePublic.openStatusOpen : t.storePublic.openStatusClosed}</span>
                        <span className="font-normal text-stone-500">({openStatus.detailLabel})</span>
                      </span>
                    </>
                  );
                })()}
                {Boolean(store.freeDeliveryThresholdXOF && store.freeDeliveryThresholdXOF > 0) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F5132] tabular-nums">
                      <Truck className="w-3.5 h-3.5" />
                      <span>{t.storePublic.freeDeliveryFrom} {formatXOF(store.freeDeliveryThresholdXOF || 0)}</span>
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs text-stone-600 max-w-xl line-clamp-2">
                {store.description}
              </p>

              {/* Validated public social links for merchant credibility */}
              {validatedSocials.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5 text-xs">
                  {validatedSocials.map((social, idx) => (
                    <React.Fragment key={social.key}>
                      {idx > 0 && <span aria-hidden="true" className="text-stone-300">·</span>}
                      <a
                        href={social.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-stone-700 hover:text-[#0F5132] hover:underline transition-colors"
                      >
                        <span>{social.label}</span>
                        <ExternalLink className="w-3 h-3 text-stone-400" />
                      </a>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Contact & Sharing CTAs */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {store.whatsappNumber && (
              <button
                type="button"
                onClick={handleContactWhatsApp}
                className="min-h-[40px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShareStore}
              className="min-h-[40px] px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] border border-emerald-200/80 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              title={t.storePublic.shareTitle}
            >
              {copiedStoreLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedStoreLink ? t.common.copied : t.common.share}</span>
            </button>

            {store.callNumber && (
              <button
                type="button"
                onClick={handleCall}
                className="min-h-[40px] px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                title={t.storePublic.callTitle}
              >
                <Phone className="w-4 h-4 text-stone-600" />
                <span className="hidden sm:inline">{t.common.call}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsQRModalOpen(true)}
              className="min-h-[40px] px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              title={t.storePublic.qrTitle}
            >
              <QrCode className="w-4 h-4 text-[#0F5132]" />
              <span className="hidden sm:inline">{t.common.qrCode}</span>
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
                  <strong>{t.storePublic.deliveryPrefix}</strong> {store.deliverySettings.zones[0]?.name || 'Lomé'} {t.storePublic.deliveryFrom}{' '}
                  {formatXOF(store.deliverySettings.zones[0]?.feeXOF ?? 1000)}
                </>
              ) : (
                <strong>{t.storePublic.homeDeliveryDisabled}</strong>
              )}
              {store.deliverySettings.pickupEnabled !== false && (
                <> · {t.storePublic.freePickupAt} ({store.neighborhood})</>
              )}
            </span>
          </div>
          <span className="text-[11px] text-[#0F5132] font-semibold">
            {t.storePublic.directPaymentNote}
          </span>
        </div>
      </div>

      {/* Main Catalog Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* Search, Categories, Stock Filter & Sort Bar */}
        <div className="space-y-3 mb-6">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#0F5132] text-white shadow-xs'
                    : 'bg-white text-stone-700 border border-stone-200 hover:bg-[#F7F2E8]'
                }`}
              >
                {t.storePublic.allCatalog} ({storeProducts.length})
              </button>
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#0F5132] text-white shadow-xs'
                      : 'bg-white text-stone-700 border border-stone-200 hover:bg-[#F7F2E8]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Search, In-stock toggle & Sort */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px] sm:w-56">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.storePublic.searchArticlePlaceholder}
                  className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132] shadow-2xs"
                />
              </div>

              <button
                type="button"
                onClick={() => setOnlyInStock((prev) => !prev)}
                aria-pressed={onlyInStock}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  onlyInStock
                    ? 'bg-emerald-50 border-[#0F5132] text-[#0F5132]'
                    : 'bg-white border-stone-200 text-stone-700 hover:bg-[#F7F2E8]'
                }`}
              >
                {t.storePublic.inStockFilter}
              </button>

              <select
                aria-label={t.storePublic.sortAria}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'price_asc' | 'price_desc')}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-white border border-stone-200 rounded-xl text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132] cursor-pointer"
              >
                <option value="newest">{t.storePublic.sortNewest}</option>
                <option value="price_asc">{t.storePublic.sortPriceAsc}</option>
                <option value="price_desc">{t.storePublic.sortPriceDesc}</option>
              </select>
            </div>
          </div>

          {(searchQuery.trim() || selectedCategory !== 'all' || onlyInStock) && (
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>
                <strong className="text-stone-800 tabular-nums">{filteredProducts.length}</strong>{' '}
                {filteredProducts.length > 1 ? t.storePublic.shownPlural : t.storePublic.shownSingular}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setOnlyInStock(false);
                }}
                className="text-[#0F5132] font-semibold hover:underline cursor-pointer"
              >
                {t.common.reset}
              </button>
            </div>
          )}
        </div>

        {/* Product Grid (2 columns on mobile Android, 4 on desktop) */}
        {storeProducts.length === 0 && !productLoadTimedOut && isStoreProductsLoading(store.id) ? (
          <ProductGridSkeleton count={8} />
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-xl border border-stone-200 p-12 text-center">
            <p className="text-sm font-semibold text-stone-800 mb-1">{t.storePublic.noProductTitle}</p>
            <p className="text-xs text-stone-500 mb-4">
              {t.storePublic.noProductDesc}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setOnlyInStock(false);
              }}
              className="px-4 py-2 text-xs font-semibold text-[#0F5132] bg-emerald-50 rounded-xl hover:bg-emerald-100 cursor-pointer"
            >
              {t.storePublic.resetFilters}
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
                  {t.storePublic.verifiedReviewsTitle} ({storeReviews.length})
                </h3>
                <p className="text-xs text-slate-500">
                  {t.storePublic.verifiedReviewsDesc}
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

      {/* Viral Merchant Acquisition CTA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-4">
        <div className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <img
              src={MINISTORE_LOGO_URL}
              alt="MINISTORE Togo"
              className="w-11 h-11 object-contain rounded-xl bg-[#FDF4DE] p-1 border border-stone-200 shrink-0"
            />
            <div>
              <p className="text-sm font-bold text-stone-900">
                {t.storePublic.ctaTitle}
              </p>
              <p className="text-xs text-stone-600 mt-0.5">
                {t.storePublic.ctaDescBefore} <strong className="text-[#0F5132]">MINISTORE Togo</strong> {t.storePublic.ctaDescAfter}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isMerchant) {
                navigateTo({ type: 'merchant_dashboard' });
              } else {
                openAuthModal('register', 'merchant');
              }
            }}
            className="min-h-[42px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isMerchant ? t.storePublic.ctaOpenSpace : t.storePublic.ctaLaunchStore}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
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
