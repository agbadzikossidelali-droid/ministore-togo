import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  evaluatePromoCode,
  isFreeDeliveryUnlocked,
  normalizePromoCode
} from '../lib/businessHours';
import {
  DEFAULT_PRODUCT_IMAGE_URL,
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
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [fullName, setFullName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phoneNumber || '+228 ');
  const [city, setCity] = useState('Lomé');
  const [neighborhood, setNeighborhood] = useState<string>(LOME_NEIGHBORHOODS[0]);
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clientRequestIdRef = useRef<string>(
    `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const cartSignature = cart
    .map((i) => `${i.product.id}:${i.selectedVariant?.id || 'base'}:${i.quantity}`)
    .join('|');

  useEffect(() => {
    clientRequestIdRef.current = `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }, [cartSignature, deliveryMode, selectedZoneId, appliedPromoCode]);

  const storeId = cart.length > 0 ? cart[0].product.storeId : undefined;
  const store = stores.find((s) => s.id === storeId);

  // Sync user identity once authenticated
  useEffect(() => {
    if (currentUser?.displayName && !fullName.trim()) {
      setFullName(currentUser.displayName);
    }
    if (currentUser?.phoneNumber && (!phone.trim() || phone.trim() === '+228')) {
      setPhone(currentUser.phoneNumber);
    }
  }, [currentUser]);

  // Sync delivery mode & selected zone with active store configuration
  useEffect(() => {
    if (!store) return;
    const zones = store.deliverySettings.zones || [];
    if (zones.length > 0 && !zones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(zones[0].id);
    } else if (zones.length === 0) {
      setSelectedZoneId('');
    }

    const homeAllowed = store.deliverySettings.homeDeliveryEnabled !== false;
    const pickupAllowed = store.deliverySettings.pickupEnabled !== false;
    if (deliveryMode === 'delivery' && !homeAllowed && pickupAllowed) {
      setDeliveryMode('pickup');
    } else if (deliveryMode === 'pickup' && !pickupAllowed && homeAllowed) {
      setDeliveryMode('delivery');
    }
  }, [store?.id, store?.deliverySettings.homeDeliveryEnabled, store?.deliverySettings.pickupEnabled]);

  if (!isCartOpen) return null;

  const zones = store?.deliverySettings.zones || [];
  const selectedZone = zones.find((z) => z.id === selectedZoneId) || zones[0];
  const homeDeliveryEnabled = store?.deliverySettings.homeDeliveryEnabled !== false;
  const pickupEnabled = store?.deliverySettings.pickupEnabled !== false;

  // Promo & free-delivery threshold calculations (authoritatively re-checked on server)
  const promoEval = evaluatePromoCode(store, cartTotalXOF, appliedPromoCode);
  const activePromo = promoEval.appliedPromo;
  const discountXOF = promoEval.discountXOF;
  const discountedSubtotalXOF = Math.max(0, cartTotalXOF - discountXOF);
  const freeDeliveryThreshold = Number(store?.freeDeliveryThresholdXOF || 0);
  const freeDeliveryUnlocked =
    deliveryMode === 'delivery' && isFreeDeliveryUnlocked(store, discountedSubtotalXOF);
  const remainingForFreeDelivery =
    deliveryMode === 'delivery' && freeDeliveryThreshold > 0 && !freeDeliveryUnlocked
      ? Math.max(0, freeDeliveryThreshold - discountedSubtotalXOF)
      : 0;

  // Delivery fee calculation (supports 0 XOF free zones properly via nullish coalescing)
  const baseDeliveryFee = deliveryMode === 'delivery' ? (selectedZone?.feeXOF ?? 1000) : 0;
  const deliveryFee = freeDeliveryUnlocked ? 0 : baseDeliveryFee;
  const totalAmountXOF = discountedSubtotalXOF + deliveryFee;

  const hasActiveStorePromos = Boolean(store?.promoCodes?.some((p) => p.isActive));

  const handleApplyPromo = () => {
    const cleaned = normalizePromoCode(promoInput);
    if (!cleaned) {
      setAppliedPromoCode('');
      setPromoFeedback(null);
      return;
    }
    const result = evaluatePromoCode(store, cartTotalXOF, cleaned);
    if (result.errorMessage || !result.appliedPromo) {
      setAppliedPromoCode('');
      setPromoFeedback(result.errorMessage || 'Code promo invalide.');
      return;
    }
    setAppliedPromoCode(result.appliedPromo.code);
    setPromoInput(result.appliedPromo.code);
    setPromoFeedback(null);
  };

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    if (nextCity === 'Lomé') {
      if (!LOME_NEIGHBORHOODS.includes(neighborhood as any)) {
        setNeighborhood(LOME_NEIGHBORHOODS[0]);
      }
    } else {
      if (LOME_NEIGHBORHOODS.includes(neighborhood as any)) {
        setNeighborhood('Centre-ville');
      }
    }
  };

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
    if (deliveryMode === 'delivery') {
      if (!neighborhood.trim()) {
        setErrorMsg('Veuillez préciser votre quartier ou secteur au Togo.');
        return false;
      }
      if (!address.trim()) {
        setErrorMsg('Veuillez préciser votre repère ou adresse de livraison au Togo.');
        return false;
      }
    }
    setErrorMsg(null);
    return true;
  };

  const handleCheckout = async (launchWhatsApp = false) => {
    if (cart.length === 0 || !store || isSubmitting) return;
    if (!validateForm()) return;

    const phoneVal = validateTogolesePhone(phone);
    const effectiveNeighborhood = deliveryMode === 'pickup' ? (store.neighborhood || 'Boutique') : neighborhood.trim();
    const deliveryNotePrefix =
      deliveryMode === 'delivery' && selectedZone ? `Zone: ${selectedZone.name}` : '';
    const mergedNotes = [deliveryNotePrefix, notes.trim()].filter(Boolean).join(' · ').slice(0, 300);

    const customerInfo: CustomerOrderInfo = {
      fullName: fullName.trim().slice(0, 100),
      phone: phoneVal.cleaned,
      email: currentUser?.email || undefined,
      city: deliveryMode === 'pickup' ? store.city : city,
      neighborhood: effectiveNeighborhood.slice(0, 100),
      deliveryAddress: deliveryMode === 'delivery' ? address.trim().slice(0, 250) : undefined,
      notes: mergedNotes || undefined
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

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const newOrder = await createOrder({
        storeId: store.id,
        customerId: currentUser?.uid,
        customerInfo,
        items,
        deliveryMode,
        deliveryZoneId: deliveryMode === 'delivery' ? selectedZone?.id : undefined,
        deliveryFeeXOF: deliveryFee,
        subtotalXOF: cartTotalXOF,
        discountXOF,
        promoCode: activePromo?.code,
        totalXOF: totalAmountXOF,
        source: launchWhatsApp ? 'whatsapp_direct' : 'web_internal',
        clientRequestId: clientRequestIdRef.current
      });

      clientRequestIdRef.current = `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      setAppliedPromoCode('');
      setPromoInput('');
      setPromoFeedback(null);
      setIsCartOpen(false);

      if (launchWhatsApp && store.whatsappNumber) {
        const trackingUrl = `${window.location.origin}/suivi/${newOrder.orderCode}`;
        const waMessage = generateOrderWhatsAppMessage(newOrder, store.name, trackingUrl);
        openWhatsAppChat(store.whatsappNumber, waMessage);
      }

      navigateTo({ type: 'order_tracking', orderCode: newOrder.orderCode });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Une erreur est survenue lors de la validation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={() => !isSubmitting && setIsCartOpen(false)}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      {/* Drawer Container */}
      <div className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col z-10 overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-[#FCFBF7]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0F5132] flex items-center justify-center text-white">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Mon Panier</h2>
              <p className="text-xs text-stone-500">
                {cartCount} article{cartCount > 1 ? 's' : ''} {store ? `· ${store.name}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={() => !isSubmitting && setIsCartOpen(false)}
            className="p-2 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-200/60 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#F7F2E8] flex items-center justify-center text-stone-400">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-base font-semibold text-stone-900 mb-1">Votre panier est vide</h3>
              <p className="text-xs text-stone-500 max-w-xs mx-auto mb-6">
                Découvrez les boutiques togolaises et ajoutez des articles à votre panier.
              </p>
              <button
                onClick={() => setIsCartOpen(false)}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0A3822] rounded-xl cursor-pointer"
              >
                Continuer mes achats
              </button>
            </div>
          ) : (
            <>
              {/* Itemized List */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                  Articles sélectionnés
                </div>
                {cart.map((item, idx) => {
                  const mainImg = item.product.images.find((i) => i.isMain) || item.product.images[0];
                  const itemImg = mainImg?.url || DEFAULT_PRODUCT_IMAGE_URL;
                  return (
                    <div
                      key={`${item.product.id}_${item.selectedVariant?.id || 'base'}`}
                      className="p-3 rounded-xl border border-stone-200 bg-white flex gap-3 items-center"
                    >
                      <img
                        src={itemImg}
                        alt={item.product.title}
                        onError={(e) => {
                          if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                            e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                          }
                        }}
                        className="w-16 h-16 object-cover rounded-lg bg-[#F7F2E8] shrink-0"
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
                            disabled={
                              item.quantity >=
                              Math.min(
                                50,
                                item.selectedVariant
                                  ? item.selectedVariant.stockQuantity
                                  : item.product.stockQuantity
                              )
                            }
                            className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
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
                    disabled={!homeDeliveryEnabled}
                    onClick={() => setDeliveryMode('delivery')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      !homeDeliveryEnabled
                        ? 'opacity-45 cursor-not-allowed border-stone-200 bg-stone-50'
                        : deliveryMode === 'delivery'
                        ? 'border-[#0F5132] bg-emerald-50/60 text-stone-900 ring-1 ring-[#0F5132]'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Truck className="w-4 h-4 text-[#0F5132]" />
                      <span className="text-xs font-bold">Livraison Togo</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      {homeDeliveryEnabled ? 'À domicile ou au bureau' : 'Indisponible'}
                    </p>
                    {homeDeliveryEnabled && (
                      <p className="text-xs font-mono font-semibold text-stone-900 mt-1">
                        {selectedZone?.feeXOF === 0 ? 'Gratuit' : `+ ${formatXOF(selectedZone?.feeXOF ?? 1000)}`}
                      </p>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!pickupEnabled}
                    onClick={() => setDeliveryMode('pickup')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      !pickupEnabled
                        ? 'opacity-45 cursor-not-allowed border-stone-200 bg-stone-50'
                        : deliveryMode === 'pickup'
                        ? 'border-[#0F5132] bg-emerald-50/60 text-stone-900 ring-1 ring-[#0F5132]'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Store className="w-4 h-4 text-[#0F5132]" />
                      <span className="text-xs font-bold">Retrait Boutique</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      {pickupEnabled ? 'Click & Collect' : 'Indisponible'}
                    </p>
                    {pickupEnabled && (
                      <p className="text-xs font-mono font-semibold text-[#0F5132] mt-1">
                        Gratuit (0 FCFA)
                      </p>
                    )}
                  </button>
                </div>

                {deliveryMode === 'delivery' && zones.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Zone de livraison proposée par {store?.name}
                    </label>
                    <select
                      value={selectedZone?.id || ''}
                      onChange={(e) => setSelectedZoneId(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} — {formatXOF(z.feeXOF)} ({z.estimatedTime})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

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
                          onChange={(e) => handleCityChange(e.target.value)}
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
                          {city === 'Lomé' ? 'Quartier de Lomé *' : `Quartier / Secteur (${city}) *`}
                        </label>
                        {city === 'Lomé' ? (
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
                        ) : (
                          <input
                            type="text"
                            value={neighborhood}
                            onChange={(e) => setNeighborhood(e.target.value)}
                            placeholder={`Ex: Centre ${city}`}
                            className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600"
                          />
                        )}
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
              {/* Optional Promo Code input (shown if merchant has active promo codes) */}
              {hasActiveStorePromos && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Tag className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(normalizePromoCode(e.target.value))}
                        placeholder="Code promo (ex: LOME10)"
                        className="w-full pl-8 pr-2.5 py-2 text-xs font-mono uppercase bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0F5132]"
                      />
                    </div>
                    {activePromo ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromoCode('');
                          setPromoInput('');
                          setPromoFeedback(null);
                        }}
                        className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Retirer
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Appliquer
                      </button>
                    )}
                  </div>
                  {promoFeedback && (
                    <p className="text-[11px] text-rose-600 font-medium">{promoFeedback}</p>
                  )}
                  {activePromo && discountXOF > 0 && (
                    <p className="text-[11px] text-[#0F5132] font-medium">
                      Code {activePromo.code} appliqué (-{formatXOF(discountXOF)})
                    </p>
                  )}
                </div>
              )}

              {/* Free delivery threshold hint */}
              {deliveryMode === 'delivery' && freeDeliveryThreshold > 0 && (
                <p className="text-[11px] font-medium text-[#0F5132] tabular-nums">
                  {freeDeliveryUnlocked
                    ? 'Livraison offerte débloquée sur cette commande.'
                    : `Ajoutez ${formatXOF(remainingForFreeDelivery)} pour profiter de la livraison offerte.`}
                </p>
              )}

            {/* Totals */}
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Sous-total articles</span>
                <span className="font-mono font-medium tabular-nums">{formatXOF(cartTotalXOF)}</span>
              </div>
              {discountXOF > 0 && activePromo && (
                <div className="flex justify-between text-[#0F5132] font-medium">
                  <span>Remise promo ({activePromo.code})</span>
                  <span className="font-mono tabular-nums">-{formatXOF(discountXOF)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Frais de réception</span>
                <span className="font-mono font-medium tabular-nums">
                  {deliveryFee > 0 ? formatXOF(deliveryFee) : 'Gratuit'}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-stone-900 pt-2 border-t border-stone-200">
                <span>Total à régler</span>
                <span className="font-mono text-base text-[#0F5132] tabular-nums">
                  {formatXOF(totalAmountXOF)}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 italic text-right">
                Paiement direct à la livraison ou par Flooz/Mixx au commerçant
              </p>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {/* Option A: Hybrid Web + WhatsApp */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleCheckout(true)}
                className="w-full min-h-[44px] py-3 px-4 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white font-semibold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">{isSubmitting ? 'Envoi...' : 'Commander sur WhatsApp'}</span>
              </button>

              {/* Option B: Standard In-App Order */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleCheckout(false)}
                className="w-full min-h-[44px] py-3 px-4 bg-[#EAB308] hover:bg-yellow-400 disabled:opacity-60 text-stone-950 font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="truncate">{isSubmitting ? 'Validation...' : 'Valider sur MINISTORE'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
