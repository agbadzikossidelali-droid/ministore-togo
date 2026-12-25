import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  ShoppingBag,
  Star,
  Store as StoreIcon,
  X
} from 'lucide-react';
import { StoreCardGridSkeleton } from '../PageSkeleton';
import { ProductCard } from '../ProductCard';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { auditStoreQuality } from '../../lib/storeQuality';
import { resolveEffectiveSubscription } from '../../lib/subscriptionUtils';
import {
  DEFAULT_STORE_BANNER_URL,
  DEMO_SHOWCASE_STORE_IDS,
  MINISTORE_LOGO_URL,
  SECTORS_LIST
} from '../../lib/togoData';

interface MarketHomeSectionProps {
  viewMode?: 'products' | 'stores';
  onBackToMarket?: () => void;
}

type ProductSortOption = 'popular' | 'price_asc' | 'price_desc';

const normalizeText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const MarketHomeSection: React.FC<MarketHomeSectionProps> = ({
  viewMode = 'products',
  onBackToMarket
}) => {
  const { t } = useLanguage();
  const {
    stores,
    products,
    navigateTo,
    hasMoreStores,
    isLoadingStores,
    isLoadingMoreStores,
    loadMoreStores,
    serverNowOffsetMs,
    marketSector,
    setMarketSector,
    marketSearchQuery,
    setMarketSearchQuery,
    marketCity,
    setMarketCity,
    marketVerifiedOnly,
    setMarketVerifiedOnly,
    resetMarketFilters
  } = useStore();

  const [sortBy, setSortBy] = useState<ProductSortOption>('popular');
  const [visibleProductCount, setVisibleProductCount] = useState<number>(20);

  const sectorLabelById = useMemo(
    () => new Map(SECTORS_LIST.map((s) => [s.id, s.label])),
    []
  );

  const nowMs = Date.now() + serverNowOffsetMs;
  const publicStores = useMemo(() => stores.filter((s) => s.isActive), [stores]);
  const activeStoresById = useMemo(
    () => new Map(publicStores.map((s) => [s.id, s])),
    [publicStores]
  );

  const verifiedStoreIds = useMemo(() => {
    const set = new Set<string>();
    for (const store of publicStores) {
      const eff = resolveEffectiveSubscription(store.subscription, nowMs, store.createdAt);
      if (
        eff.plan === 'starter' ||
        eff.plan === 'business' ||
        DEMO_SHOWCASE_STORE_IDS.has(store.id)
      ) {
        set.add(store.id);
      }
    }
    return set;
  }, [publicStores, nowMs]);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.isPublished && activeStoresById.has(p.storeId)),
    [products, activeStoresById]
  );

  const normalizedQuery = normalizeText(marketSearchQuery.trim());
  const hasActiveFilter =
    marketSector !== 'all' ||
    marketCity !== 'all' ||
    marketVerifiedOnly ||
    Boolean(normalizedQuery);

  const filteredProducts = useMemo(() => {
    const sectorNorm =
      marketSector === 'all' ? '' : normalizeText(sectorLabelById.get(marketSector) || '');

    const matches = publishedProducts.filter((product) => {
      const parentStore = activeStoresById.get(product.storeId);
      if (!parentStore) return false;

      if (marketVerifiedOnly && !verifiedStoreIds.has(parentStore.id)) {
        return false;
      }

      if (marketSector !== 'all') {
        const categoryNorm = normalizeText(product.category || '');
        const matchesStoreSector = parentStore.sector === marketSector;
        const matchesCategory =
          categoryNorm.includes(normalizeText(marketSector)) ||
          (sectorNorm ? categoryNorm.includes(sectorNorm) : false);
        if (!matchesStoreSector && !matchesCategory) return false;
      }

      if (
        marketCity !== 'all' &&
        (parentStore.city || '').trim().toLowerCase() !== marketCity.toLowerCase()
      ) {
        return false;
      }

      if (!normalizedQuery) return true;
      const haystack = normalizeText(
        [
          product.title,
          product.description || '',
          product.category || '',
          parentStore.name,
          parentStore.city || '',
          parentStore.neighborhood || '',
          sectorLabelById.get(parentStore.sector) || ''
        ].join(' ')
      );
      return haystack.includes(normalizedQuery);
    });

    if (sortBy === 'price_asc') {
      return matches.slice().sort((a, b) => a.priceXOF - b.priceXOF);
    }
    if (sortBy === 'price_desc') {
      return matches.slice().sort((a, b) => b.priceXOF - a.priceXOF);
    }
    return matches.slice().sort((a, b) => {
      const storeA = activeStoresById.get(a.storeId);
      const storeB = activeStoresById.get(b.storeId);
      const effA = storeA
        ? resolveEffectiveSubscription(storeA.subscription, nowMs, storeA.createdAt)
        : null;
      const effB = storeB
        ? resolveEffectiveSubscription(storeB.subscription, nowMs, storeB.createdAt)
        : null;
      const priorityDiff =
        Number(Boolean(effB?.priorityListing)) - Number(Boolean(effA?.priorityListing));
      if (priorityDiff !== 0) return priorityDiff;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [
    publishedProducts,
    activeStoresById,
    verifiedStoreIds,
    marketSector,
    marketCity,
    marketVerifiedOnly,
    normalizedQuery,
    sectorLabelById,
    sortBy,
    nowMs
  ]);

  const filteredStores = useMemo(() => {
    return publicStores
      .filter((s) => {
        if (marketVerifiedOnly && !verifiedStoreIds.has(s.id)) return false;
        if (marketSector !== 'all' && s.sector !== marketSector) return false;
        if (
          marketCity !== 'all' &&
          (s.city || '').trim().toLowerCase() !== marketCity.toLowerCase()
        ) {
          return false;
        }
        if (!normalizedQuery) return true;
        const haystack = normalizeText(
          [
            s.name,
            s.description,
            s.city,
            s.neighborhood,
            s.sector,
            sectorLabelById.get(s.sector) || ''
          ].join(' ')
        );
        return haystack.includes(normalizedQuery);
      })
      .slice()
      .sort((a, b) => {
        const effA = resolveEffectiveSubscription(a.subscription, nowMs, a.createdAt);
        const effB = resolveEffectiveSubscription(b.subscription, nowMs, b.createdAt);
        const priorityDiff = Number(effB.priorityListing) - Number(effA.priorityListing);
        if (priorityDiff !== 0) return priorityDiff;
        return auditStoreQuality(b).priorityScore - auditStoreQuality(a).priorityScore;
      });
  }, [
    publicStores,
    verifiedStoreIds,
    marketSector,
    marketCity,
    marketVerifiedOnly,
    normalizedQuery,
    sectorLabelById,
    nowMs
  ]);

  const visibleProducts = filteredProducts.slice(0, visibleProductCount);
  const hasMoreProducts = filteredProducts.length > visibleProductCount;

  const activeChips = hasActiveFilter ? (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {marketSector !== 'all' && (
        <button
          type="button"
          onClick={() => setMarketSector('all')}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-[#0F5132] border border-emerald-200 rounded-full font-semibold cursor-pointer"
        >
          <span>{t.sectors[marketSector]}</span>
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      {marketCity !== 'all' && (
        <button
          type="button"
          onClick={() => setMarketCity('all')}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-100 text-stone-800 border border-stone-200 rounded-full font-semibold cursor-pointer"
        >
          <span>{marketCity}</span>
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      {marketVerifiedOnly && (
        <button
          type="button"
          onClick={() => setMarketVerifiedOnly(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-[#0F5132] border border-emerald-200 rounded-full font-semibold cursor-pointer"
        >
          <BadgeCheck className="w-3.5 h-3.5" />
          <span>{t.home.verifiedOnlyChip}</span>
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      {marketSearchQuery.trim() && (
        <button
          type="button"
          onClick={() => setMarketSearchQuery('')}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-100 text-stone-800 border border-stone-200 rounded-full font-semibold cursor-pointer"
        >
          <span>“{marketSearchQuery.trim()}”</span>
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={resetMarketFilters}
        className="text-xs font-semibold text-[#0F5132] hover:underline ml-1 cursor-pointer"
      >
        {t.common.reset}
      </button>
    </div>
  ) : null;

  // DEDICATED STORES DIRECTORY PAGE (/boutiques)
  if (viewMode === 'stores') {
    return (
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-14 space-y-5">
        {onBackToMarket && (
          <button
            type="button"
            onClick={onBackToMarket}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-700 hover:text-[#0F5132] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{t.home.backToMarketplace}</span>
          </button>
        )}

        {activeChips}

        <section id="boutiques-togo" className="space-y-4">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-stone-200">
            <div className="flex items-baseline gap-2">
              <h1 className="text-lg sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                {marketVerifiedOnly ? t.nav.verifiedStoresLink : t.home.storesHeading}
              </h1>
              <span className="text-xs font-mono tabular-nums text-stone-500">
                ({filteredStores.length})
              </span>
            </div>
          </div>

          {isLoadingStores && publicStores.length === 0 ? (
            <StoreCardGridSkeleton count={3} />
          ) : filteredStores.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center space-y-3">
              <StoreIcon className="w-8 h-8 text-stone-300 mx-auto" />
              <p className="text-sm font-bold text-stone-900">
                {marketSearchQuery.trim() || marketCity !== 'all'
                  ? t.home.emptySearchTitle
                  : t.home.emptySectorTitle}
              </p>
              <button
                type="button"
                onClick={resetMarketFilters}
                className="min-h-[38px] px-4 py-2 bg-[#0F5132] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                {t.home.seeAllStores}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStores.map((store) => {
                const effectiveSub = resolveEffectiveSubscription(
                  store.subscription,
                  nowMs,
                  store.createdAt
                );
                const isDemoStore = DEMO_SHOWCASE_STORE_IDS.has(store.id);
                const statusNote = isDemoStore
                  ? t.home.demoBadge
                  : effectiveSub.plan === 'business'
                  ? t.home.certifiedPro
                  : effectiveSub.plan === 'starter'
                  ? t.home.verified
                  : t.sectors[store.sector];

                return (
                  <button
                    key={store.id}
                    type="button"
                    onClick={() => navigateTo({ type: 'store_public', slug: store.slug })}
                    className="group text-left bg-white rounded-2xl border border-stone-200/90 hover:border-[#0F5132]/50 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col hover:-translate-y-0.5"
                  >
                    <div className="relative h-36 bg-stone-100 overflow-hidden">
                      <img
                        src={store.bannerUrl || DEFAULT_STORE_BANNER_URL}
                        alt={store.name}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (!e.currentTarget.src.endsWith(DEFAULT_STORE_BANNER_URL)) {
                            e.currentTarget.src = DEFAULT_STORE_BANNER_URL;
                          }
                        }}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 text-white text-xs font-medium truncate">
                        {store.city}
                        {store.neighborhood ? ` · ${store.neighborhood}` : ''}
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col w-full">
                      <div className="flex items-center gap-2.5 mb-2">
                        <img
                          src={store.logoUrl || MINISTORE_LOGO_URL}
                          alt={store.name}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            if (!e.currentTarget.src.endsWith(MINISTORE_LOGO_URL)) {
                              e.currentTarget.src = MINISTORE_LOGO_URL;
                            }
                          }}
                          className="w-8 h-8 rounded-lg object-cover border border-stone-200 bg-[#FDF4DE] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold text-stone-900 group-hover:text-[#0F5132] transition-colors truncate">
                            {store.name}
                          </h3>
                          <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                            <span className="truncate">{statusNote}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-stone-700 font-medium tabular-nums shrink-0">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              {store.metrics.ratingAvg.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed mb-3">
                        {store.description}
                      </p>

                      <div className="mt-auto pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs">
                        <span className="text-stone-500">{t.home.whatsappAvailable}</span>
                        <span className="font-semibold text-[#0F5132] group-hover:translate-x-0.5 transition-transform">
                          {t.common.visit} →
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {isLoadingMoreStores && (
            <div className="mt-4">
              <StoreCardGridSkeleton count={3} />
            </div>
          )}

          {hasMoreStores && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={loadMoreStores}
                disabled={isLoadingMoreStores}
                className="min-h-[40px] px-5 py-2 bg-white hover:bg-stone-50 disabled:opacity-60 border border-stone-300 text-stone-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer disabled:cursor-wait"
              >
                {isLoadingMoreStores ? t.home.loadingMoreStores : t.home.loadMoreStores}
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // MAIN HOMEPAGE (/): ONLY PRODUCTS FROM ALL STORES
  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 pb-14 space-y-5">
      {activeChips}

      <section id="catalogue-produits" className="space-y-3.5 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-200">
          <div className="flex items-baseline gap-2">
            <h1 className="text-base sm:text-xl font-extrabold text-stone-900 tracking-tight">
              {marketSector === 'all' ? t.home.productsHeading : t.sectors[marketSector]}
            </h1>
            <span className="text-xs font-mono tabular-nums text-stone-500">
              ({filteredProducts.length})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="market-sort" className="text-xs text-stone-500 whitespace-nowrap">
              {t.home.sortLabel}
            </label>
            <select
              id="market-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ProductSortOption)}
              className="min-h-[32px] px-2.5 py-1 text-xs font-medium bg-white border border-stone-200 rounded-lg text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 cursor-pointer"
            >
              <option value="popular">{t.home.sortPopular}</option>
              <option value="price_asc">{t.home.sortPriceAsc}</option>
              <option value="price_desc">{t.home.sortPriceDesc}</option>
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 sm:p-10 text-center space-y-3">
            <ShoppingBag className="w-8 h-8 text-stone-300 mx-auto" />
            <p className="text-sm font-bold text-stone-900">{t.home.noProductsMatch}</p>
            <p className="text-xs text-stone-500">{t.home.emptyDesc}</p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetMarketFilters}
                className="min-h-[38px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {t.common.reset}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-3.5">
              {visibleProducts.map((product) => {
                const parentStore = activeStoresById.get(product.storeId);
                const storeLocation = parentStore
                  ? [parentStore.city, parentStore.neighborhood].filter(Boolean).join(' · ')
                  : undefined;
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    storeName={parentStore?.name}
                    storeSlug={parentStore?.slug}
                    storeWhatsappNumber={parentStore?.whatsappNumber}
                    storeLocation={storeLocation}
                    isStoreVerified={parentStore ? verifiedStoreIds.has(parentStore.id) : false}
                  />
                );
              })}
            </div>

            {hasMoreProducts && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleProductCount((prev) => prev + 20)}
                  className="min-h-[40px] px-5 py-2 bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  {t.home.showMoreProducts} ({filteredProducts.length - visibleProductCount})
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
