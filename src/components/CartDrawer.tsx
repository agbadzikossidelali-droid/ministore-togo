import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle,
  Clock,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  formatXOF,
  LOME_NEIGHBORHOODS,
  TOGO_CITIES,
  validateTogolesePhone
} from '../lib/togoData';
import { generateOrderWhatsAppMessage, openWhatsAppChat } from '../lib/whatsapp';
import { CustomerOrderInfo, DeliveryMode, OrderItem } from '../types';

export const CartDrawer: React.FC = () => {
  const { currentUser } = useAuth();
  const {
    cart,
    cartTotalXOF,
    cartCount,
    updateCartQuantity,
    removeFromCart,
    isCartOpen,
    setIsCartOpen,
    createOrder,
    navigateTo,
    stores
  } = useStore();

  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('delivery');
  const [fullName, setFullName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phoneNumber || '+228 90 ');
  const [city, setCity] = useState('Lomé');
  const [neighborhood, setNeighborhood] = useState<string>(LOME_NEIGHBORHOODS[0]);
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isCartOpen) return null;

  // Group items by store if any (in normal flows, buyers order from 1 store)
  const storeId = cart.length > 0 ? cart[0].product.storeId : undefined;
  const store = stores.find((s) => s.id === storeId);

  // Delivery fee calculation
  const deliveryFee = deliveryMode === 'delivery' ? (store?.deliverySettings.zones[0]?.feeXOF || 1000) : 0;
  const totalAmountXOF = cartTotalXOF + deliveryFee;

  const validateForm = (): boolean => {
    if (!fullName.trim()) {
      setErrorMsg('Veuillez renseigner votre nom complet.');
      return false;
    }
    const phoneVal = validateTogolesePhone(phone);
    if (!phoneVal.isValid) {
      setErrorMsg('Numéro togolais invalide. Format attendu : 8 chiffres (ex: 90 12 34 56 ou 70 12 34 56).');
      return false;
    }
    if (deliveryMode === 'delivery' && !address.trim()) {
      setErrorMsg('Veuillez préciser votre repère ou adresse de livraison au Togo.');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleCheckout = (launchWhatsApp = false) => {
    if (cart.length === 0 || !store) return;
    if (!validateForm()) return;

    const customerInfo: CustomerOrderInfo = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: currentUser?.email,
      city,
      neighborhood,
      deliveryAddress: deliveryMode === 'delivery' ? address.trim() : undefined,
      notes: notes.trim() || undefined
    };

    const items: OrderItem[] = cart.map((item) => ({
      productId: item.product.id,
      variantId: item.selectedVariant?.id,
      title: item.product.title,
      variantLabel: item.selectedVariant
        ? Object.entries(item.selectedVariant.combination)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' · ')
        : undefined,
      unitPriceXOF: item.unitPriceXOF,
      quantity: item.quantity,
      totalPriceXOF: item.unitPriceXOF * item.quantity,
      imageUrl: item.product.images[0]?.url
    }));

    try {
      const newOrder = createOrder({
        storeId: store.id,
        customerId: currentUser?.uid,
        customerInfo,
        items,
        deliveryMode,
        deliveryFeeXOF: deliveryFee,
        subtotalXOF: cartTotalXOF,
        totalXOF: totalAmountXOF,
        source: launchWhatsApp ? 'whatsapp_direct' : 'web_internal'
      });

      setIsCartOpen(false);

      if (launchWhatsApp && store.whatsappNumber) {
        const trackingUrl = `${window.location.origin}/suivi/${newOrder.orderCode}`;
        const waMessage = generateOrderWhatsAppMessage(newOrder, store.name, trackingUrl);
        openWhatsAppChat(store.whatsappNumber, waMessage);
      }

      navigateTo({ type: 'order_tracking', orderCode: newOrder.orderCode });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Une erreur est survenue.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      {/* Drawer Container */}
      <div className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col z-10 overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Mon Panier</h2>
              <p className="text-xs text-slate-500">
                {cartCount} article{cartCount > 1 ? 's' : ''} {store ? `· ${store.name}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsCartOpen(false)}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-1">Votre panier est vide</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto mb-6">
                Découvrez les boutiques togolaises et ajoutez des articles à votre panier.
              </p>
              <button
                onClick={() => setIsCartOpen(false)}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                Continuer mes achats
              </button>
            </div>
          ) : (
            <>
              {/* Itemized List */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Articles sélectionnés
                </div>
                {cart.map((item, idx) => {
                  const itemImg = item.product.images[0]?.url;
                  return (
                    <div
                      key={`${item.product.id}_${item.selectedVariant?.id || 'base'}`}
                      className="p-3 rounded-lg border border-slate-200 bg-white flex gap-3 items-center"
                    >
                      <img
                        src={itemImg}
                        alt={item.product.title}
                        className="w-16 h-16 object-cover rounded-md bg-slate-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-semibold text-slate-900 truncate">
                          {item.product.title}
                        </h4>
                        {item.selectedVariant && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {Object.entries(item.selectedVariant.combination)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' · ')}
                          </p>
                        )}
                        <p className="text-xs font-bold font-mono text-slate-900 mt-1 tabular-nums">
                          {formatXOF(item.unitPriceXOF)}
                        </p>
                      </div>

                      {/* Controls */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center border border-slate-200 rounded-md">
                          <button
                            onClick={() => updateCartQuantity(idx, item.quantity - 1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label="Diminuer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-mono font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateCartQuantity(idx, item.quantity + 1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label="Augmenter"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeFromCart(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                          aria-label="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Delivery vs Pickup Selector */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Mode de réception
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('delivery')}
                    className={`p-3 rounded-lg border text-left transition-all ${
                      deliveryMode === 'delivery'
                        ? 'border-blue-600 bg-blue-50/50 text-blue-900 ring-1 ring-blue-600'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Truck className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-bold">Livraison Togo</span>
                    </div>
                    <p className="text-[11px] text-slate-500">À domicile ou au bureau</p>
                    <p className="text-xs font-mono font-semibold text-slate-900 mt-1">
                      + {formatXOF(store?.deliverySettings.zones[0]?.feeXOF || 1000)}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMode('pickup')}
                    className={`p-3 rounded-lg border text-left transition-all ${
                      deliveryMode === 'pickup'
                        ? 'border-blue-600 bg-blue-50/50 text-blue-900 ring-1 ring-blue-600'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Store className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-bold">Retrait Boutique</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Click & Collect</p>
                    <p className="text-xs font-mono font-semibold text-emerald-600 mt-1">
                      Gratuit (0 FCFA)
                    </p>
                  </button>
                </div>

                {deliveryMode === 'pickup' && store?.deliverySettings.pickupAddress && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>Lieu de retrait : <strong>{store.deliverySettings.pickupAddress}</strong></span>
                  </div>
                )}
              </div>

              {/* Customer Coordinates Form */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Vos coordonnées au Togo
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Nom complet *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex: Ablavi Mensah"
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Téléphone Togo *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+228 90 12 34 56"
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                    />
                  </div>
                </div>

                {deliveryMode === 'delivery' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Ville *
                        </label>
                        <select
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                        >
                          {TOGO_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Quartier de Lomé *
                        </label>
                        <select
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                        >
                          {LOME_NEIGHBORHOODS.map((q) => (
                            <option key={q} value={q}>
                              {q}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Repère précis / Rue / Maison *
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Ex: Face Pharmacie Ramco, maison portail bleu"
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Instructions particulières (optionnel)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Appelez avant d’arriver"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>
              </div>

              {/* Error Message */}
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
                  {errorMsg}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer & Checkout Buttons */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 space-y-3">
            {/* Totals */}
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Sous-total articles</span>
                <span className="font-mono font-medium">{formatXOF(cartTotalXOF)}</span>
              </div>
              <div className="flex justify-between">
                <span>Frais de réception</span>
                <span className="font-mono font-medium">
                  {deliveryFee > 0 ? formatXOF(deliveryFee) : 'Gratuit'}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total à régler</span>
                <span className="font-mono text-base text-blue-700 tabular-nums">
                  {formatXOF(totalAmountXOF)}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 italic text-right">
                Paiement direct à la livraison ou par Flooz/Mixx au commerçant
              </p>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {/* Option A: Hybrid Web + WhatsApp */}
              <button
                type="button"
                onClick={() => handleCheckout(true)}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">Commander sur WhatsApp</span>
              </button>

              {/* Option B: Standard In-App Order */}
              <button
                type="button"
                onClick={() => handleCheckout(false)}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="truncate">Valider sur MINISTORE</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
