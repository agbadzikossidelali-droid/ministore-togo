import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Store as StoreIcon,
  X
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { DEFAULT_PRODUCT_IMAGE_URL, formatXOF } from '../lib/togoData';
import { generateDirectProductWhatsAppMessage, openWhatsAppChat } from '../lib/whatsapp';
import { Product, ProductVariant } from '../types';

interface ProductCardProps {
  product: Product;
  storeWhatsappNumber?: string;
  storeName?: string;
  storeSlug?: string;
  storeLocation?: string;
  isStoreVerified?: boolean;
  autoOpen?: boolean;
  onQuickViewChange?: (isOpen: boolean) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  storeWhatsappNumber,
  storeName = 'Boutique',
  storeSlug,
  storeLocation,
  isStoreVerified = false,
  autoOpen = false,
  onQuickViewChange
}) => {
  const { addToCart, wishlist, toggleWishlist, showToast, navigateTo } = useStore();
  const { t } = useLanguage();
  const isFavorite = wishlist.includes(product.id);

  // Variant selection state
  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    return product.variants && product.variants.length > 0 ? product.variants[0].id : '';
  });

  // Quick-view modal state
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [modalQty, setModalQty] = useState(1);
  const [copiedProductLink, setCopiedProductLink] = useState(false);

  const selectedVariant: ProductVariant | undefined = product.variants?.find((v) => v.id === selectedVariantId);
  const currentPrice = selectedVariant?.priceXOF || product.priceXOF;
  const currentStock = selectedVariant ? selectedVariant.stockQuantity : product.stockQuantity;
  const isOutOfStock = currentStock <= 0;

  const images = product.images && product.images.length > 0
    ? product.images
    : [{ id: 'fallback', url: DEFAULT_PRODUCT_IMAGE_URL, isMain: true }];
  const mainImage = images.find((i) => i.isMain) || images[0];
  const activeModalImage = images[activeImageIdx] || mainImage;

  const handleAddToCart = (qty = 1) => {
    if (isOutOfStock) return;
    addToCart(product, qty, selectedVariant);
  };

  const productShareUrl =
    storeSlug && typeof window !== 'undefined'
      ? `${window.location.origin}/boutique/${encodeURIComponent(storeSlug)}/produit/${encodeURIComponent(product.id)}`
      : undefined;

  useEffect(() => {
    if (autoOpen) {
      const mainIdx = images.findIndex((i) => i.isMain);
      setActiveImageIdx(mainIdx >= 0 ? mainIdx : 0);
      setModalQty(1);
      setIsQuickViewOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen, product.id]);

  const handleDirectWhatsApp = () => {
    if (!storeWhatsappNumber) return;
    const msg = generateDirectProductWhatsAppMessage(
      storeName,
      product,
      selectedVariant,
      undefined,
      productShareUrl
    );
    openWhatsAppChat(storeWhatsappNumber, msg);
  };

  const handleShareProduct = async () => {
    if (!productShareUrl) return;
    const shareTitle = `${product.title} — ${formatXOF(currentPrice)} | ${storeName}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: `Découvrez ${product.title} à ${formatXOF(currentPrice)} chez ${storeName} sur MINISTORE Togo.`,
          url: productShareUrl
        });
        return;
      } catch {
        // User cancelled or Web Share unavailable; fall back to copy
      }
    }
    try {
      await navigator.clipboard?.writeText(productShareUrl);
      setCopiedProductLink(true);
      showToast(t.product.productLinkCopiedToast);
      window.setTimeout(() => setCopiedProductLink(false), 2500);
    } catch {
      showToast(t.product.copyFailedToast);
    }
  };

  const openQuickView = () => {
    const mainIdx = images.findIndex((i) => i.isMain);
    setActiveImageIdx(mainIdx >= 0 ? mainIdx : 0);
    setModalQty(1);
    setIsQuickViewOpen(true);
    onQuickViewChange?.(true);
  };

  const closeQuickView = () => {
    setIsQuickViewOpen(false);
    onQuickViewChange?.(false);
  };

  return (
    <>
      <div
        onClick={openQuickView}
        className="group bg-white rounded-2xl border border-stone-200/90 hover:border-[#0F5132]/50 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden cursor-pointer"
      >
        {/* Product Image Container */}
        <div className="relative aspect-[4/3] bg-[#F7F2E8] overflow-hidden">
          <img
            src={mainImage?.url || DEFAULT_PRODUCT_IMAGE_URL}
            alt={product.title}
            referrerPolicy="no-referrer"
            onError={(e) => {
              if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
              }
            }}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />

          {/* Photo count badge if multi-image */}
          {images.length > 1 && (
            <span className="absolute top-2.5 left-2.5 text-[10px] font-semibold bg-stone-950/70 text-white px-2 py-0.5 rounded-md backdrop-blur-xs">
              {images.length} {t.product.photosWord}
            </span>
          )}

          {/* Favorite Heart Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id, {
                storeId: product.storeId,
                storeSlug,
                storeName,
                title: product.title,
                category: product.category,
                priceXOF: currentPrice,
                imageUrl: mainImage?.url || ''
              });
            }}
            className={`absolute top-2 right-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full backdrop-blur-md transition-colors cursor-pointer ${
              isFavorite ? 'bg-rose-50 text-rose-600' : 'bg-white/85 text-stone-600 hover:text-rose-600'
            }`}
            aria-label={t.product.addToFavoritesAria}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-600' : ''}`} />
          </button>

          {/* Stock Status Badge */}
          <div className="absolute bottom-2.5 left-2.5">
            {isOutOfStock ? (
              <span className="text-[11px] font-semibold bg-stone-900/90 text-rose-300 px-2 py-0.5 rounded-md backdrop-blur-xs">
                {t.product.outOfStock}
              </span>
            ) : currentStock <= product.lowStockThreshold ? (
              <span className="text-[11px] font-semibold bg-amber-600/95 text-white px-2 py-0.5 rounded-md backdrop-blur-xs">
                {t.product.onlyLeftPrefix} {currentStock}
              </span>
            ) : (
              <span className="text-[11px] font-medium bg-[#0F5132]/90 text-white px-2 py-0.5 rounded-md backdrop-blur-xs">
                {t.product.inStockPrefix} ({currentStock})
              </span>
            )}
          </div>
        </div>

        {/* Content Area */}
        <div className="p-2.5 sm:p-3.5 flex flex-col flex-1">
          <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-stone-500 mb-1">
            <span className="font-medium truncate">{product.category}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openQuickView();
              }}
              className="text-[11px] font-semibold text-[#0F5132] hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <Eye className="w-3 h-3 hidden sm:block" />
              <span>{t.common.details}</span>
            </button>
          </div>

          {/* Title */}
          <h3
            onClick={openQuickView}
            className="text-sm font-semibold text-stone-900 line-clamp-2 leading-snug mb-2 group-hover:text-[#0F5132] transition-colors cursor-pointer"
          >
            {product.title}
          </h3>

          {/* Variants Selector Chips if available */}
          {product.hasVariants && product.variants && product.variants.length > 1 && (
            <div className="mb-3">
              <p className="text-[11px] text-stone-500 mb-1">{t.product.optionLabel}</p>
              <div className="flex flex-wrap gap-1.5">
                {product.variants.map((v) => {
                  const label = Object.values(v.combination).join(' · ');
                  const isSelected = v.id === selectedVariantId;
                  const isVariantOut = v.stockQuantity <= 0;
                  return (
                    <button
                      type="button"
                      key={v.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedVariantId(v.id);
                      }}
                      disabled={isVariantOut}
                      className={`text-xs px-2 py-1 rounded-md border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#0F5132] bg-emerald-50 text-[#0F5132] font-semibold'
                          : isVariantOut
                          ? 'border-stone-200 bg-stone-100 text-stone-400 line-through cursor-not-allowed'
                          : 'border-stone-200 text-stone-700 hover:border-stone-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Store / Verified mini row */}
          <div className="flex items-center justify-between gap-1 text-[11px] text-stone-500 mb-1">
            <span className="truncate flex items-center gap-1">
              {isStoreVerified && (
                <BadgeCheck className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
              )}
              <span className="truncate">{storeName}</span>
            </span>
          </div>

          {/* Pricing: Bold Tabular FCFA */}
          <div className="mt-auto pt-1 flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-sm sm:text-base font-extrabold font-mono text-stone-900 tabular-nums">
                {formatXOF(currentPrice)}
              </span>
              {product.compareAtPriceXOF && product.compareAtPriceXOF > currentPrice && (
                <span className="text-[11px] text-stone-400 line-through font-mono tabular-nums">
                  {formatXOF(product.compareAtPriceXOF)}
                </span>
              )}
            </div>
          </div>

          {/* Action Buttons: 1. + Panier | 2. WhatsApp Direct or Quick-View */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 mt-2.5 sm:mt-3 pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleAddToCart(1);
              }}
              disabled={isOutOfStock}
              className={`min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2.5 text-[11px] sm:text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                isOutOfStock
                  ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
                  : 'bg-[#0F5132] hover:bg-[#0A3822] text-white shadow-xs'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
              <span>{t.product.cartBtn}</span>
            </button>

            {storeWhatsappNumber ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDirectWhatsApp();
                }}
                className="min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2.5 text-[11px] sm:text-xs font-semibold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] border border-emerald-200 transition-all whitespace-nowrap cursor-pointer"
                title={t.product.whatsappOrderTitle}
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
                <span>{t.common.whatsapp}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openQuickView();
                }}
                className="min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2 text-[11px] sm:text-xs font-semibold rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 whitespace-nowrap cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
                <span>{t.common.details}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* PRODUCT QUICK-VIEW DETAIL MODAL */}
      {isQuickViewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={closeQuickView}
        >
          <div className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs" />
          <div
            className="relative bg-white rounded-t-3xl md:rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-hidden z-10 border border-stone-200 flex flex-col mt-auto md:my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeQuickView}
              className="absolute top-3 right-3 z-20 min-w-[38px] min-h-[38px] rounded-full bg-white/90 hover:bg-stone-100 text-stone-700 flex items-center justify-center shadow-sm cursor-pointer"
              aria-label={t.product.closeQuickViewAria}
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2">
              {/* Left: Gallery */}
              <div className="bg-[#F7F2E8] p-3 sm:p-4 flex flex-col justify-between gap-2.5">
                <div className="relative aspect-square rounded-2xl overflow-hidden bg-white border border-stone-200">
                  <img
                    src={activeModalImage?.url || DEFAULT_PRODUCT_IMAGE_URL}
                    alt={product.title}
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                        e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length)}
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-stone-800 flex items-center justify-center shadow-xs cursor-pointer"
                        aria-label={t.product.prevPhotoAria}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-stone-800 flex items-center justify-center shadow-xs cursor-pointer"
                        aria-label={t.product.nextPhotoAria}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {/* Alibaba-style Photos X/Y Counter */}
                  <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 text-[11px] font-semibold bg-stone-950/70 text-white px-2.5 py-0.5 rounded-full backdrop-blur-xs tabular-nums">
                    Photos {activeImageIdx + 1}/{images.length}
                  </span>
                </div>

                {images.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {images.map((img, idx) => (
                      <button
                        type="button"
                        key={img.id || idx}
                        onClick={() => setActiveImageIdx(idx)}
                        className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                          idx === activeImageIdx ? 'border-[#0F5132]' : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={`${product.title} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Info & Actions */}
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                    <span className="font-semibold text-[#0F5132] inline-flex items-center gap-1">
                      {isStoreVerified && (
                        <BadgeCheck className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
                      )}
                      <span>{storeName}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{product.category}</span>
                    {storeLocation && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 text-stone-600">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{storeLocation}</span>
                        </span>
                      </>
                    )}
                  </div>

                  <h2 className="text-lg sm:text-xl font-bold text-stone-900 leading-snug pr-6">
                    {product.title}
                  </h2>

                  <div className="flex items-baseline gap-2.5">
                    <span className="text-2xl font-extrabold font-mono text-[#0F5132] tabular-nums">
                      {formatXOF(currentPrice)}
                    </span>
                    {product.compareAtPriceXOF && product.compareAtPriceXOF > currentPrice && (
                      <span className="text-sm text-stone-400 line-through font-mono tabular-nums">
                        {formatXOF(product.compareAtPriceXOF)}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed whitespace-pre-line max-h-36 overflow-y-auto">
                    {product.description || t.product.fallbackDesc}
                  </p>

                  {/* Variants inside modal */}
                  {product.hasVariants && product.variants && product.variants.length > 0 && (
                    <div className="pt-1">
                      <p className="text-[11px] font-semibold text-stone-700 mb-1.5">{t.product.chooseOption}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {product.variants.map((v) => {
                          const label = Object.values(v.combination).join(' · ');
                          const isSelected = v.id === selectedVariantId;
                          const isVariantOut = v.stockQuantity <= 0;
                          return (
                            <button
                              type="button"
                              key={v.id}
                              onClick={() => setSelectedVariantId(v.id)}
                              disabled={isVariantOut}
                              className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-[#0F5132] bg-emerald-50 text-[#0F5132] font-bold'
                                  : isVariantOut
                                  ? 'border-stone-200 bg-stone-100 text-stone-400 line-through cursor-not-allowed'
                                  : 'border-stone-200 text-stone-700 hover:border-stone-300'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quantity & Stock */}
                  <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                    <div className="flex items-center border border-stone-300 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-stone-700 hover:bg-stone-100 cursor-pointer"
                        aria-label={t.product.decreaseQtyAria}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono font-bold">{modalQty}</span>
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.min(Math.max(1, currentStock), Math.min(50, q + 1)))}
                        disabled={isOutOfStock || modalQty >= currentStock}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-stone-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        aria-label={t.product.increaseQtyAria}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-xs font-semibold text-stone-600">
                      {isOutOfStock ? t.product.outOfStock : `${currentStock} ${t.product.availableCount}`}
                    </span>
                  </div>
                </div>

                {productShareUrl && (
                  <button
                    type="button"
                    onClick={handleShareProduct}
                    className="w-full min-h-[38px] py-2 px-4 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {copiedProductLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                        <span className="text-[#0F5132]">{t.product.linkCopiedShare}</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-stone-500" />
                        <span>{t.product.shareArticle}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Alibaba-Style Fixed Bottom Action Bar (La boutique | Discuter | Commander) */}
            <div className="shrink-0 bg-white border-t border-stone-200 px-3 sm:px-5 py-2.5 flex items-center gap-2.5">
              {storeSlug && (
                <button
                  type="button"
                  onClick={() => {
                    closeQuickView();
                    navigateTo({ type: 'store_public', slug: storeSlug });
                  }}
                  className="flex flex-col items-center justify-center min-w-[64px] py-1 px-1.5 rounded-xl text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer shrink-0"
                >
                  <StoreIcon className="w-4 h-4 text-[#0F5132]" />
                  <span className="text-[10px] font-semibold mt-0.5 leading-tight whitespace-nowrap">
                    {t.home.visitStoreShort}
                  </span>
                </button>
              )}

              {storeWhatsappNumber && (
                <button
                  type="button"
                  onClick={handleDirectWhatsApp}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-full border border-[#0F5132] bg-white hover:bg-emerald-50 text-[#0F5132] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>{t.home.chatWhatsAppShort}</span>
                </button>
              )}

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  handleAddToCart(modalQty);
                  closeQuickView();
                }}
                className={`flex-1 min-h-[42px] px-4 py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isOutOfStock
                    ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
                    : 'bg-[#0F5132] hover:bg-[#0A3822] text-white'
                }`}
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>{isOutOfStock ? t.common.unavailable : t.home.orderNowShort}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
