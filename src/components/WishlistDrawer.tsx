import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Heart, Store as StoreIcon, Trash2, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { DEFAULT_PRODUCT_IMAGE_URL, formatXOF } from '../lib/togoData';
import type { WishlistItemSnapshot } from '../types';

export const WishlistDrawer: React.FC = () => {
  const { t } = useLanguage();
  const {
    wishlist,
    wishlistItems,
    products,
    stores,
    isWishlistOpen,
    setIsWishlistOpen,
    toggleWishlist,
    navigateTo
  } = useStore();

  const resolvedFavorites: WishlistItemSnapshot[] = wishlist
    .map((productId): WishlistItemSnapshot | null => {
      const liveProduct = products.find((p) => p.id === productId);
      const cached = wishlistItems.find((item) => item.productId === productId);
      const storeId = liveProduct?.storeId || cached?.storeId || '';
      const store = storeId ? stores.find((s) => s.id === storeId) : undefined;
      const resolvedSlug = store?.slug || cached?.storeSlug;
      if (liveProduct) {
        const mainImg = liveProduct.images?.find((i) => i.isMain) || liveProduct.images?.[0];
        return {
          productId: liveProduct.id,
          storeId: liveProduct.storeId,
          ...(resolvedSlug ? { storeSlug: resolvedSlug } : {}),
          storeName: store?.name || cached?.storeName || t.wishlist.defaultStoreName,
          title: liveProduct.title,
          category: liveProduct.category,
          priceXOF: liveProduct.priceXOF,
          imageUrl: mainImg?.url || cached?.imageUrl || '',
          savedAt: cached?.savedAt || liveProduct.createdAt
        };
      }
      if (cached) {
        return {
          ...cached,
          ...(resolvedSlug ? { storeSlug: resolvedSlug } : {}),
          storeName: store?.name || cached.storeName || t.wishlist.defaultStoreName
        };
      }
      return null;
    })
    .filter((item): item is WishlistItemSnapshot => item !== null);

  const handleOpenFavorite = (item: WishlistItemSnapshot) => {
    setIsWishlistOpen(false);
    if (item.storeSlug) {
      navigateTo({ type: 'store_public', slug: item.storeSlug, productId: item.productId });
    } else {
      navigateTo({ type: 'home' });
    }
  };

  return (
    <AnimatePresence>
      {isWishlistOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t.wishlist.dialogAria}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setIsWishlistOpen(false)}
            className="absolute inset-0 bg-stone-950/55 backdrop-blur-xs"
          />

          {/* Slide-over panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md bg-[#FCFBF7] h-full shadow-2xl border-l border-stone-200 flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-white border-b border-stone-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <Heart className="w-4 h-4 fill-rose-600" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-stone-900">
                    {t.wishlist.titlePrefix} ({wishlist.length})
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    {t.wishlist.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsWishlistOpen(false)}
                aria-label={t.wishlist.closeAria}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {resolvedFavorites.length === 0 ? (
                <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-4 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#F7F2E8] text-stone-400 flex items-center justify-center">
                    <Heart className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-stone-900">
                    {t.wishlist.emptyTitle}
                  </h3>
                  <p className="text-xs text-stone-500 max-w-xs leading-relaxed">
                    {t.wishlist.emptyDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsWishlistOpen(false);
                      navigateTo({ type: 'home' });
                    }}
                    className="min-h-[42px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    {t.wishlist.exploreStores}
                  </button>
                </div>
              ) : (
                resolvedFavorites.map((item) => (
                  <div
                    key={item.productId}
                    className="bg-white rounded-2xl border border-stone-200/90 p-3 flex items-center gap-3 shadow-2xs hover:border-[#0F5132]/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenFavorite(item)}
                      className="w-20 h-20 rounded-xl bg-[#F7F2E8] overflow-hidden shrink-0 cursor-pointer"
                    >
                      <img
                        src={item.imageUrl || DEFAULT_PRODUCT_IMAGE_URL}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                            e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mb-0.5">
                        <StoreIcon className="w-3 h-3 text-[#0F5132] shrink-0" />
                        <span className="truncate">{item.storeName || t.wishlist.defaultStoreName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenFavorite(item)}
                        className="text-left text-xs font-semibold text-stone-900 hover:text-[#0F5132] line-clamp-2 leading-snug cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <p className="text-sm font-bold font-mono text-[#0F5132] tabular-nums mt-1">
                        {formatXOF(item.priceXOF)}
                      </p>
                    </div>

                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenFavorite(item)}
                        aria-label={`${t.common.visit} ${item.title}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-emerald-50 hover:bg-[#0F5132] text-[#0F5132] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(item.productId)}
                        aria-label={`${t.common.remove} ${item.title}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {resolvedFavorites.length > 0 && (
              <div className="p-4 bg-white border-t border-stone-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsWishlistOpen(false);
                    navigateTo({ type: 'account' });
                  }}
                  className="text-xs font-semibold text-[#0F5132] hover:underline cursor-pointer"
                >
                  {t.wishlist.viewInAccount}
                </button>
                <button
                  type="button"
                  onClick={() => setIsWishlistOpen(false)}
                  className="min-h-[40px] px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  {t.common.continueShopping}
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
