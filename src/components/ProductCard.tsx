import React, { useState } from 'react';
import { Check, Heart, MessageCircle, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatXOF } from '../lib/togoData';
import { generateDirectProductWhatsAppMessage, openWhatsAppChat } from '../lib/whatsapp';
import { Product, ProductVariant } from '../types';

interface ProductCardProps {
  product: Product;
  storeWhatsappNumber?: string;
  storeName?: string;
  storeSlug?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  storeWhatsappNumber,
  storeName = 'Boutique',
  storeSlug
}) => {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const isFavorite = wishlist.includes(product.id);

  // Variant selection state
  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    return product.variants && product.variants.length > 0 ? product.variants[0].id : '';
  });

  const selectedVariant: ProductVariant | undefined = product.variants?.find((v) => v.id === selectedVariantId);
  const currentPrice = selectedVariant?.priceXOF || product.priceXOF;
  const currentStock = selectedVariant ? selectedVariant.stockQuantity : product.stockQuantity;
  const isOutOfStock = currentStock <= 0;

  const mainImage = product.images.find((i) => i.isMain) || product.images[0];

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, 1, selectedVariant);
  };

  const handleDirectWhatsApp = () => {
    if (!storeWhatsappNumber) return;
    const storeUrl = storeSlug ? `${window.location.origin}/boutique/${storeSlug}` : undefined;
    const msg = generateDirectProductWhatsAppMessage(
      storeName,
      product,
      selectedVariant,
      undefined,
      storeUrl
    );
    openWhatsAppChat(storeWhatsappNumber, msg);
  };

  return (
    <div className="group bg-white rounded-xl border border-slate-200/90 hover:border-slate-300 shadow-sm hover:shadow transition-all duration-200 flex flex-col overflow-hidden">
      {/* Product Image Container */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <img
          src={mainImage?.url}
          alt={product.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Favorite Heart Button */}
        <button
          onClick={() => toggleWishlist(product.id)}
          className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-md transition-colors ${isFavorite ? 'bg-rose-50 text-rose-600' : 'bg-white/80 text-slate-600 hover:text-rose-600'}`}
          aria-label="Ajouter aux favoris"
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-600' : ''}`} />
        </button>

        {/* Stock Status Badge */}
        <div className="absolute bottom-2.5 left-2.5">
          {isOutOfStock ? (
            <span className="text-[11px] font-semibold bg-slate-900/90 text-rose-300 px-2 py-0.5 rounded backdrop-blur-sm">
              Rupture de stock
            </span>
          ) : currentStock <= product.lowStockThreshold ? (
            <span className="text-[11px] font-semibold bg-amber-500/90 text-white px-2 py-0.5 rounded backdrop-blur-sm">
              Plus que {currentStock} en stock
            </span>
          ) : (
            <span className="text-[11px] font-medium bg-emerald-700/80 text-white px-2 py-0.5 rounded backdrop-blur-sm">
              En stock ({currentStock})
            </span>
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1">
        {/* Category & Metadata: Unboxed Text */}
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
          <span className="font-medium truncate">{product.category}</span>
          {product.hasVariants && (
            <>
              <span aria-hidden="true">·</span>
              <span>Variantes</span>
            </>
          )}
        </div>

        {/* Title */}
        <h3 className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug mb-2 group-hover:text-blue-600 transition-colors">
          {product.title}
        </h3>

        {/* Variants Selector Pills if available */}
        {product.hasVariants && product.variants && product.variants.length > 1 && (
          <div className="mb-3">
            <p className="text-[11px] text-slate-500 mb-1">Choisir l’option :</p>
            <div className="flex flex-wrap gap-1.5">
              {product.variants.map((v) => {
                const label = Object.values(v.combination).join(' · ');
                const isSelected = v.id === selectedVariantId;
                const isVariantOut = v.stockQuantity <= 0;
                return (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVariantId(v.id)}
                    disabled={isVariantOut}
                    className={`text-xs px-2 py-1 rounded border transition-all ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold shadow-xs'
                        : isVariantOut
                        ? 'border-slate-200 bg-slate-100 text-slate-400 line-through cursor-not-allowed'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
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
        <div className="mt-auto pt-2 flex items-baseline justify-between border-t border-slate-100">
          <div className="flex items-baseline gap-2">
            <span className="text-base sm:text-lg font-bold font-mono text-slate-900 tabular-nums">
              {formatXOF(currentPrice)}
            </span>
            {product.compareAtPriceXOF && product.compareAtPriceXOF > currentPrice && (
              <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                {formatXOF(product.compareAtPriceXOF)}
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons: 1. Add to Cart (Internal) | 2. WhatsApp Direct */}
        <div className="grid grid-cols-2 gap-2 mt-3 pt-2">
          <button
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg transition-all ${
              isOutOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Panier</span>
          </button>

          {storeWhatsappNumber ? (
            <button
              onClick={handleDirectWhatsApp}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-xs"
              title="Commander directement sur WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">WhatsApp</span>
            </button>
          ) : (
            <button
              onClick={handleAddToCart}
              className="flex items-center justify-center py-2 px-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Détails
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
