import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  CreditCard,
  LayoutGrid,
  Package,
  Star,
  Store as StoreIcon,
  X
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { SECTOR_FALLBACK_IMAGES, SECTOR_ICON_MAP } from '../lib/sectorIcons';
import { DEFAULT_PRODUCT_IMAGE_URL, SECTORS_LIST } from '../lib/togoData';
import { StoreSector } from '../types';

interface CategoryMegaMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CategoryMegaMenu: React.FC<CategoryMegaMenuProps> = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const {
    stores,
    products,
    marketSector,
    setMarketSector,
    setMarketSearchQuery,
    setMarketVerifiedOnly,
    navigateTo
  } = useStore();

  const [hoveredSector, setHoveredSector] = useState<StoreSector | 'all'>('all');

  const activeStoresById = useMemo(
    () => new Map(stores.filter((s) => s.isActive).map((s) => [s.id, s])),
    [stores]
  );

  const publishedProducts = useMemo(
    () => products.filter((p) => p.isPublished && activeStoresById.has(p.storeId)),
    [products, activeStoresById]
  );

  const productsBySector = useMemo(() => {
    const map = new Map<StoreSector, typeof publishedProducts>();
    for (const product of publishedProducts) {
      const store = activeStoresById.get(product.storeId);
      if (!store) continue;
      const list = map.get(store.sector) || [];
      list.push(product);
      map.set(store.sector, list);
    }
    return map;
  }, [publishedProducts, activeStoresById]);

  if (!isOpen) return null;

  const activePreviewSector = hoveredSector;

  const handleSelectSector = (sector: StoreSector | 'all') => {
    setMarketSector(sector);
    setMarketVerifiedOnly(false);
    navigateTo({ type: 'home', section: 'market' });
    onClose();
    window.setTimeout(() => {
      document.getElementById('catalogue-produits')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 60);
  };

  const handleSelectQuickProduct = (query: string) => {
    setMarketSector('all');
    setMarketSearchQuery(query);
    navigateTo({ type: 'home', section: 'market' });
    onClose();
    window.setTimeout(() => {
      document.getElementById('catalogue-produits')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 60);
  };

  // Visual sections shown in the right mega-panel (mirrors Alibaba Screenshot 1)
  const previewSections: StoreSector[] =
    activePreviewSector === 'all'
      ? ['vetements', 'electronique', 'alimentation', 'sacs', 'cosmetiques', 'chaussures']
      : [activePreviewSector];

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label={t.nav.allCategoriesBtn}>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      {/* Panel Container */}
      <div className="relative z-10 bg-white w-full max-w-5xl max-h-[88vh] mt-[60px] md:mt-[106px] mx-auto md:rounded-b-2xl rounded-b-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
        {/* Panel Top Strip */}
        <div className="px-4 sm:px-5 py-3 border-b border-stone-200 flex items-center justify-between gap-3 bg-stone-50/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <LayoutGrid className="w-4 h-4 text-[#0F5132] shrink-0" />
            <h2 className="text-sm font-extrabold text-stone-900 truncate">
              {t.nav.allCategoriesBtn}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-stone-200/70 text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two-Column Alibaba Mega Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[260px_1fr] overflow-hidden">
          {/* Left Column: All Categories with Icons */}
          <div className="overflow-y-auto border-b md:border-b-0 md:border-r border-stone-200 py-2 bg-white">
            <button
              type="button"
              onMouseEnter={() => setHoveredSector('all')}
              onClick={() => handleSelectSector('all')}
              className={`w-full px-4 py-2.5 text-left text-xs flex items-center justify-between gap-2.5 transition-colors cursor-pointer border-l-[3px] ${
                activePreviewSector === 'all' || marketSector === 'all'
                  ? 'border-[#0F5132] bg-emerald-50/80 text-[#0F5132] font-bold'
                  : 'border-transparent text-stone-700 hover:bg-stone-50'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Star className="w-4 h-4 shrink-0 text-[#EAB308]" />
                <span className="truncate">{t.home.allCategoriesOption}</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-stone-400 shrink-0">
                {publishedProducts.length}
              </span>
            </button>

            {SECTORS_LIST.map((sec) => {
              const Icon = SECTOR_ICON_MAP[sec.id];
              const count = productsBySector.get(sec.id)?.length || 0;
              const isHighlighted = activePreviewSector === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onMouseEnter={() => setHoveredSector(sec.id)}
                  onClick={() => handleSelectSector(sec.id)}
                  className={`w-full px-4 py-2.5 text-left text-xs flex items-center justify-between gap-2.5 transition-colors cursor-pointer border-l-[3px] ${
                    isHighlighted
                      ? 'border-[#0F5132] bg-emerald-50/80 text-[#0F5132] font-bold'
                      : 'border-transparent text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 text-stone-500" />
                    <span className="truncate">{t.sectors[sec.id]}</span>
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-mono tabular-nums text-stone-400 shrink-0">
                    {count > 0 && <span>{count}</span>}
                    <ChevronRight className="w-3.5 h-3.5 text-stone-300" />
                  </span>
                </button>
              );
            })}

            {/* Mobile-friendly quick marketplace links inside drawer */}
            <div className="md:hidden mt-2 pt-2 border-t border-stone-200 px-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMarketVerifiedOnly(false);
                  navigateTo({ type: 'home', section: 'stores' });
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-lg text-left text-xs font-semibold text-stone-800 hover:bg-stone-50 flex items-center gap-2.5"
              >
                <StoreIcon className="w-4 h-4 text-[#0F5132]" />
                <span>{t.nav.stores}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarketVerifiedOnly(true);
                  setMarketSector('all');
                  navigateTo({ type: 'home', section: 'stores' });
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-lg text-left text-xs font-semibold text-stone-800 hover:bg-stone-50 flex items-center gap-2.5"
              >
                <BadgeCheck className="w-4 h-4 text-[#0F5132]" />
                <span>{t.nav.verifiedStoresLink}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigateTo({ type: 'home', section: 'pricing' });
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-lg text-left text-xs font-semibold text-stone-800 hover:bg-stone-50 flex items-center gap-2.5"
              >
                <CreditCard className="w-4 h-4 text-[#0F5132]" />
                <span>{t.nav.pricing}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigateTo({ type: 'home', section: 'sell' });
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-lg text-left text-xs font-semibold text-stone-800 hover:bg-stone-50 flex items-center gap-2.5"
              >
                <StoreIcon className="w-4 h-4 text-[#0F5132]" />
                <span>{t.nav.sellOnMinistore}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigateTo({ type: 'order_tracking', orderCode: '' });
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-lg text-left text-xs font-semibold text-stone-800 hover:bg-stone-50 flex items-center gap-2.5"
              >
                <Package className="w-4 h-4 text-[#0F5132]" />
                <span>{t.nav.helpAndTrackingLink}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Visual Circular Thumbnails by Section (Desktop) */}
          <div className="hidden md:block overflow-y-auto p-5 bg-[#FCFBF7]/60 space-y-6">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
              <h3 className="text-sm font-bold text-stone-900">
                {activePreviewSector === 'all'
                  ? t.home.megaFeaturedTitle
                  : t.sectors[activePreviewSector]}
              </h3>
              <button
                type="button"
                onClick={() => handleSelectSector(activePreviewSector)}
                className="text-xs font-semibold text-[#0F5132] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t.home.megaViewAllInCategory}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {previewSections.map((secId) => {
              const secProducts = productsBySector.get(secId) || [];
              const fallbackImg = SECTOR_FALLBACK_IMAGES[secId];
              const displayItems =
                secProducts.length > 0
                  ? secProducts.slice(0, activePreviewSector === 'all' ? 5 : 10).map((p) => ({
                      key: p.id,
                      label: p.title,
                      img: p.images?.[0]?.url || fallbackImg,
                      onClick: () => handleSelectQuickProduct(p.title.split(' ').slice(0, 2).join(' '))
                    }))
                  : [
                      {
                        key: `${secId}-fallback`,
                        label: t.sectors[secId],
                        img: fallbackImg,
                        onClick: () => handleSelectSector(secId)
                      }
                    ];

              return (
                <div key={secId} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-stone-800">{t.sectors[secId]}</h4>
                    <button
                      type="button"
                      onClick={() => handleSelectSector(secId)}
                      className="text-[11px] font-medium text-stone-500 hover:text-[#0F5132] hover:underline cursor-pointer"
                    >
                      {t.home.megaSeeMore} →
                    </button>
                  </div>

                  <div className="grid grid-cols-5 lg:grid-cols-6 gap-3.5">
                    {displayItems.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={item.onClick}
                        className="group flex flex-col items-center text-center gap-1.5 cursor-pointer"
                      >
                        <div className="w-16 h-16 rounded-full overflow-hidden border border-stone-200 bg-white group-hover:border-[#0F5132] group-hover:scale-105 transition-all">
                          <img
                            src={item.img}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                                e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                              }
                            }}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-[11px] text-stone-700 group-hover:text-[#0F5132] line-clamp-2 leading-tight font-medium">
                          {item.label}
                        </span>
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => handleSelectSector(secId)}
                      className="group flex flex-col items-center text-center gap-1.5 cursor-pointer"
                    >
                      <div className="w-16 h-16 rounded-full border border-dashed border-stone-300 bg-white group-hover:border-[#0F5132] flex items-center justify-center transition-colors">
                        <LayoutGrid className="w-5 h-5 text-stone-400 group-hover:text-[#0F5132]" />
                      </div>
                      <span className="text-[11px] text-stone-600 group-hover:text-[#0F5132] font-medium">
                        {t.home.megaSeeMore}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
