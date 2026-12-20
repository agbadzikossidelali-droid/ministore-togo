import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  X
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_PRODUCT_IMAGE_URL, formatXOF } from '../lib/togoData';
import { generateDirectProductWhatsAppMessage, openWhatsAppChat } from '../lib/whatsapp';
import { Product, ProductVariant } from '../types';

interface ProductCardProps {
  product: Product;
  storeWhatsappNumber?: string;
  storeName?: string;
  storeSlug?: string;
  autoOpen?: boolean;
  onQuickViewChange?: (isOpen: boolean) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  storeWhatsappNumber,
  storeName = 'Boutique',
  storeSlug,
  autoOpen = false,
  onQuickViewChange
}) => {
  const { addToCart, wishlist, toggleWishlist, showToast } = useStore();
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
      showToast('Lien du produit copié ! Partagez-le sur WhatsApp ou Facebook.');
      window.setTimeout(() => setCopiedProductLink(false), 2500);
    } catch {
      showToast('Impossible de copier le lien sur cet appareil.');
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
      <div className="group bg-white rounded-2xl border border-stone-200/90 hover:border-[#0F5132]/40 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden">
        {/* Product Image Container */}
        <div
          onClick={openQuickView}
          className="relative aspect-[4/3] bg-[#F7F2E8] overflow-hidden cursor-pointer"
        >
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
              {images.length} photos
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
            aria-label="Ajouter aux favoris"
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-600' : ''}`} />
          </button>

          {/* Stock Status Badge */}
          <div className="absolute bottom-2.5 left-2.5">
            {isOutOfStock ? (
              <span className="text-[11px] font-semibold bg-stone-900/90 text-rose-300 px-2 py-0.5 rounded-md backdrop-blur-xs">
                Rupture de stock
              </span>
            ) : currentStock <= product.lowStockThreshold ? (
              <span className="text-[11px] font-semibold bg-amber-600/95 text-white px-2 py-0.5 rounded-md backdrop-blur-xs">
                Plus que {currentStock}
              </span>
            ) : (
              <span className="text-[11px] font-medium bg-[#0F5132]/90 text-white px-2 py-0.5 rounded-md backdrop-blur-xs">
                En stock ({currentStock})
              </span>
            )}
          </div>
        </div>

        {/* Content Area */}
        <div className="p-3.5 sm:p-4 flex flex-col flex-1">
          <div className="flex items-center justify-between gap-2 text-xs text-stone-500 mb-1">
            <span className="font-medium truncate">{product.category}</span>
            <button
              type="button"
              onClick={openQuickView}
              className="text-[11px] font-semibold text-[#0F5132] hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>Détails</span>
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
              <p className="text-[11px] text-stone-500 mb-1">Option :</p>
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

          {/* Pricing: Tabular Numbers */}
          <div className="mt-auto pt-2 flex items-baseline justify-between border-t border-stone-100">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-base sm:text-lg font-bold font-mono text-stone-900 tabular-nums">
                {formatXOF(currentPrice)}
              </span>
              {product.compareAtPriceXOF && product.compareAtPriceXOF > currentPrice && (
                <span className="text-xs text-stone-400 line-through font-mono tabular-nums">
                  {formatXOF(product.compareAtPriceXOF)}
                </span>
              )}
            </div>
          </div>

          {/* Action Buttons: 1. Add to Cart | 2. WhatsApp Direct or Quick-View */}
          <div className="grid grid-cols-2 gap-2 mt-3 pt-1">
            <button
              type="button"
              onClick={() => handleAddToCart(1)}
              disabled={isOutOfStock}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                isOutOfStock
                  ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
                  : 'bg-[#0F5132] hover:bg-[#0A3822] text-white shadow-xs'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Panier</span>
            </button>

            {storeWhatsappNumber ? (
              <button
                type="button"
                onClick={handleDirectWhatsApp}
                className="min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] border border-emerald-200 transition-all cursor-pointer"
                title="Commander directement sur WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">WhatsApp</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openQuickView}
                className="min-h-[40px] flex items-center justify-center gap-1 py-2 px-2 text-xs font-semibold rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>Détails</span>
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
            className="relative bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden z-10 border border-stone-200 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeQuickView}
              className="absolute top-3.5 right-3.5 z-20 min-w-[40px] min-h-[40px] rounded-full bg-white/90 hover:bg-stone-100 text-stone-700 flex items-center justify-center shadow-sm cursor-pointer"
              aria-label="Fermer la fiche produit"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2">
              {/* Left: Gallery */}
              <div className="bg-[#F7F2E8] p-4 flex flex-col justify-between gap-3">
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
                        aria-label="Photo précédente"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-stone-800 flex items-center justify-center shadow-xs cursor-pointer"
                        aria-label="Photo suivante"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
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
                  <div className="flex items-center gap-2 text-xs text-stone-500">
                    <span className="font-semibold text-[#0F5132]">{storeName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.category}</span>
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
                    {product.description || 'Article proposé par un commerçant togolais sur MINISTORE Togo.'}
                  </p>

                  {/* Variants inside modal */}
                  {product.hasVariants && product.variants && product.variants.length > 0 && (
                    <div className="pt-1">
                      <p className="text-[11px] font-semibold text-stone-700 mb-1.5">Choisir une option :</p>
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
                        aria-label="Diminuer la quantité"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono font-bold">{modalQty}</span>
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.min(Math.max(1, currentStock), Math.min(50, q + 1)))}
                        disabled={isOutOfStock || modalQty >= currentStock}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-stone-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        aria-label="Augmenter la quantité"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-xs font-semibold text-stone-600">
                      {isOutOfStock ? 'Rupture de stock' : `${currentStock} disponible(s)`}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => {
                      handleAddToCart(modalQty);
                      closeQuickView();
                    }}
                    className={`w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      isOutOfStock
                        ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
                        : 'bg-[#0F5132] hover:bg-[#0A3822] text-white shadow-xs'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{isOutOfStock ? 'Indisponible' : `Ajouter au panier · ${formatXOF(currentPrice * modalQty)}`}</span>
                  </button>

                  {storeWhatsappNumber && (
                    <button
                      type="button"
                      onClick={handleDirectWhatsApp}
                      className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] border border-emerald-200 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Commander directement sur WhatsApp</span>
                    </button>
                  )}

                  {productShareUrl && (
                    <button
                      type="button"
                      onClick={handleShareProduct}
                      className="w-full min-h-[40px] py-2 px-4 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {copiedProductLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                          <span className="text-[#0F5132]">Lien copié pour WhatsApp / Facebook</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5 text-stone-500" />
                          <span>Partager cet article (aperçu WhatsApp / Facebook)</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
