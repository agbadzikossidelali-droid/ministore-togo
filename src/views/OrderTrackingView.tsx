import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Lock,
  MessageCircle,
  Search,
  Star,
  XCircle
} from 'lucide-react';
import { OrderTrackingCardSkeleton } from '../components/PageSkeleton';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { listenOrderTrackingByCode } from '../lib/firestoreService';
import { formatXOF, MINISTORE_LOGO_URL } from '../lib/togoData';
import { openWhatsAppChat } from '../lib/whatsapp';
import { OrderStatus, OrderTrackingInfo } from '../types';

interface OrderTrackingViewProps {
  orderCode?: string;
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({ orderCode: initialCode }) => {
  const { isFirebaseConnected, firebaseUser } = useAuth();
  const { t } = useLanguage();
  const { orders, stores, reviews, addReview, navigateTo, syncCustomerOrdersForStore } = useStore();
  const orderSteps = t.tracking.steps;
  const [searchInput, setSearchInput] = useState(initialCode || '');
  const [searchedCode, setSearchedCode] = useState(initialCode || '');
  const [cloudTracking, setCloudTracking] = useState<OrderTrackingInfo | null>(null);
  const [isLookupLoading, setIsLookupLoading] = useState<boolean>(
    Boolean(isFirebaseConnected && (initialCode || '').trim())
  );

  // Review Form state
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    setSearchInput(initialCode || '');
    setSearchedCode(initialCode || '');
  }, [initialCode]);

  // Listen to zero-PII public /orderTracking/{orderCode} document when Firestore is active
  useEffect(() => {
    const trimmed = searchedCode.trim();
    if (!isFirebaseConnected || !trimmed) {
      setCloudTracking(null);
      setIsLookupLoading(false);
      return;
    }

    setCloudTracking(null);
    setIsLookupLoading(true);
    const fallbackTimer = setTimeout(() => {
      setIsLookupLoading(false);
    }, 3000);

    const unsub = listenOrderTrackingByCode(trimmed, (tracking) => {
      clearTimeout(fallbackTimer);
      setCloudTracking(tracking);
      setIsLookupLoading(false);
    });

    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [isFirebaseConnected, searchedCode]);

  const order = orders.find((o) => o.orderCode.toLowerCase() === searchedCode.trim().toLowerCase());

  // Charger les détails privés de la commande uniquement pour la boutique ciblée (O(1) lectures)
  useEffect(() => {
    if (isFirebaseConnected && firebaseUser?.uid && cloudTracking?.storeId && !order) {
      syncCustomerOrdersForStore(cloudTracking.storeId);
    }
  }, [isFirebaseConnected, firebaseUser?.uid, cloudTracking?.storeId, order, syncCustomerOrdersForStore]);
  const effectiveStatus: OrderStatus | undefined = cloudTracking?.status ?? order?.status;
  const effectiveRejectionReason = cloudTracking?.rejectionReason ?? order?.rejectionReason;
  const effectiveStoreId = order?.storeId ?? cloudTracking?.storeId;
  const store = effectiveStoreId ? stores.find((s) => s.id === effectiveStoreId) : undefined;
  const displayOrderCode = order?.orderCode ?? cloudTracking?.orderCode;
  const displayCreatedAt = order?.createdAt ?? cloudTracking?.createdAt;
  const displayTotalXOF = order?.totalXOF ?? cloudTracking?.totalXOF ?? 0;
  const displayDeliveryMode = order?.deliveryMode ?? cloudTracking?.deliveryMode;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSearchedCode(searchInput.trim().toUpperCase());
      setReviewSubmitted(false);
    }
  };

  const getStepIndex = (status: OrderStatus): number => {
    switch (status) {
      case 'pending':
        return 0;
      case 'confirmed':
        return 1;
      case 'preparing':
        return 2;
      case 'ready':
        return 3;
      case 'delivered':
      case 'picked_up':
        return 4;
      default:
        return -1;
    }
  };

  const isFailed = effectiveStatus === 'cancelled' || effectiveStatus === 'rejected';
  const currentStepIdx = effectiveStatus ? getStepIndex(effectiveStatus) : 0;
  const isCompleted = effectiveStatus === 'delivered' || effectiveStatus === 'picked_up';
  const hasAnyRecord = Boolean(order || cloudTracking);

  const handleWhatsAppInquiry = () => {
    if (!displayOrderCode || !store?.whatsappNumber) return;
    const msg = `Bonjour *${store.name}*, je vous contacte au sujet de ma commande *#${displayOrderCode}* sur MINISTORE. Pouvez-vous me donner des nouvelles de l'acheminement ?`;
    openWhatsAppChat(store.whatsappNumber, msg);
  };

  const existingOrderReview = order
    ? reviews.find((r) => r.storeId === order.storeId && r.orderId === order.id)
    : undefined;
  const canSubmitVerifiedReview = Boolean(
    order &&
      (!isFirebaseConnected ||
        (firebaseUser && order.customerId && order.customerId === firebaseUser.uid))
  );

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !reviewComment.trim() || reviewSubmitting) return;
    setReviewError('');
    setReviewSubmitting(true);
    try {
      await addReview({
        storeId: order.storeId,
        orderId: order.id,
        orderCode: order.orderCode,
        customerName: order.customerInfo.fullName,
        rating,
        comment: reviewComment.trim()
      });
      setReviewSubmitted(true);
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? err.message
          : t.tracking.reviewSaveError
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FCFBF7] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header & Search */}
        <div className="text-center space-y-3">
          <img
            src={MINISTORE_LOGO_URL}
            alt="Logo MINISTORE Togo"
            className="w-14 h-14 object-contain rounded-2xl mx-auto bg-[#FDF4DE] p-1 border border-stone-200 shadow-md"
          />
          <h1 className="text-2xl font-bold text-stone-900 tracking-tight">
            {t.tracking.title}
          </h1>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {t.tracking.subtitleBefore}<strong>MN-7842</strong>{t.tracking.subtitleAfter}
          </p>

          <form onSubmit={handleSearch} className="max-w-md mx-auto flex gap-2 pt-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.tracking.searchPlaceholder}
                className="w-full text-xs font-mono font-semibold uppercase px-3 py-2.5 bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5132] shadow-2xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{t.common.verify}</span>
            </button>
          </form>
        </div>

        {/* Order Details Card */}
        {!searchedCode.trim() ? (
          <div className="bg-white rounded-2xl p-10 border border-stone-200 text-center space-y-3">
            <Search className="w-10 h-10 text-emerald-600/50 mx-auto" />
            <h3 className="text-sm font-semibold text-stone-800">{t.tracking.emptyPromptTitle}</h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              {t.tracking.emptyPromptDesc}
            </p>
          </div>
        ) : isLookupLoading && !hasAnyRecord ? (
          <OrderTrackingCardSkeleton />
        ) : !hasAnyRecord ? (
          <div className="bg-white rounded-2xl p-10 border border-stone-200 text-center space-y-3 view-tab-enter">
            <AlertCircle className="w-10 h-10 text-stone-300 mx-auto" />
            <h3 className="text-sm font-semibold text-stone-800">{t.tracking.notFoundPrefix} "{searchedCode}"</h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              {t.tracking.notFoundDesc}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden view-tab-enter">
            {/* Order Top Bar */}
            <div className="p-5 bg-[#0F5132] text-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-mono font-bold tracking-tight text-white">
                    #{displayOrderCode}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-white/15 text-[#FDE047] font-medium">
                    {store?.name || cloudTracking?.storeName || 'Boutique'}
                  </span>
                </div>
                {displayCreatedAt && (
                  <p className="text-xs text-emerald-100/80 mt-1">
                    {t.tracking.placedOn} {new Date(displayCreatedAt).toLocaleDateString('fr-TG', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>

              {store?.whatsappNumber && (
                <button
                  onClick={handleWhatsAppInquiry}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.tracking.contactSeller}</span>
                </button>
              )}
            </div>

            {/* Stepper Status Progression */}
            <div className="p-6 border-b border-slate-200 bg-slate-50/50">
              {isFailed ? (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-rose-900">
                      {effectiveStatus === 'cancelled' ? t.tracking.orderCancelledTitle : t.tracking.orderRejectedTitle}
                    </h4>
                    <p className="text-xs text-rose-700 mt-0.5">
                      {effectiveRejectionReason || t.tracking.failedDefaultDesc}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-400 mb-2 uppercase tracking-wider">
                    <span>{t.tracking.progressLabel}</span>
                    <span className="text-[#0F5132] font-bold">
                      {orderSteps[currentStepIdx]?.label || effectiveStatus}
                    </span>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="grid grid-cols-5 gap-2">
                    {orderSteps.map((step, idx) => {
                      const isPast = idx < currentStepIdx;
                      const isCurrent = idx === currentStepIdx;

                      return (
                        <div key={step.status} className="flex flex-col items-center text-center">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                              isPast
                                ? 'bg-[#0F5132] text-white'
                                : isCurrent
                                ? 'bg-[#EAB308] text-stone-950 ring-4 ring-amber-100'
                                : 'bg-stone-200 text-stone-500'
                            }`}
                          >
                            {isPast ? <Check className="w-4 h-4" /> : idx + 1}
                          </div>
                          <span
                            className={`text-[11px] font-semibold mt-2 line-clamp-1 ${
                              isCurrent ? 'text-[#0F5132] font-bold' : isPast ? 'text-stone-800' : 'text-stone-400'
                            }`}
                          >
                            {step.label}
                          </span>
                          <span className="hidden sm:inline text-[10px] text-stone-400 mt-0.5">
                            {step.desc}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Content Details: Full details if local/authorized order, Zero-PII summary if remote guest */}
            {order ? (
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Items List */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {t.tracking.orderedItems} ({order.items.length})
                  </h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="p-3 flex items-center justify-between text-xs gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                          {item.variantLabel && (
                            <p className="text-[11px] text-slate-500">{item.variantLabel}</p>
                          )}
                          <p className="text-[11px] text-slate-400">{t.tracking.qtyPrefix} {item.quantity}</p>
                        </div>
                        <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                          {formatXOF(item.totalPriceXOF)}
                        </span>
                      </div>
                    ))}
                    <div className="p-3 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-900">
                      <span>{t.tracking.totalToPay}</span>
                      <span className="font-mono text-base text-blue-700 tabular-nums">
                        {formatXOF(order.totalXOF)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delivery Info */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {t.tracking.recipientAndMode}
                  </h4>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
                    <div>
                      <span className="text-slate-400 text-[11px]">{t.tracking.recipientLabel}</span>
                      <p className="font-semibold text-slate-900">{order.customerInfo.fullName}</p>
                      <p className="text-slate-600 font-mono">{order.customerInfo.phone}</p>
                    </div>

                    <div>
                      <span className="text-slate-400 text-[11px]">{t.tracking.modeLabel}</span>
                      <p className="font-semibold text-slate-900">
                        {order.deliveryMode === 'delivery' ? t.tracking.homeDelivery : t.tracking.storePickup}
                      </p>
                      {order.deliveryMode === 'delivery' && (
                        <p className="text-slate-600">
                          {order.customerInfo.city} ({order.customerInfo.neighborhood})
                          {order.customerInfo.deliveryAddress ? ` · ${order.customerInfo.deliveryAddress}` : ''}
                        </p>
                      )}
                    </div>

                    {order.customerInfo.notes && (
                      <div>
                        <span className="text-slate-400 text-[11px]">{t.tracking.noteLabel}</span>
                        <p className="text-slate-600 italic">"{order.customerInfo.notes}"</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="text-slate-400 text-[11px]">{t.tracking.modeLabel}</span>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {displayDeliveryMode === 'delivery' ? t.tracking.homeDelivery : t.tracking.storePickup}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="text-slate-400 text-[11px]">{t.tracking.totalAmountLabel}</span>
                    <p className="font-mono font-bold text-base text-blue-700 mt-0.5 tabular-nums">
                      {formatXOF(displayTotalXOF)}
                    </p>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-100 border border-slate-200 rounded-xl flex items-start gap-2.5 text-xs text-slate-600">
                  <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <span>
                    {t.tracking.privacyNotice}
                  </span>
                </div>
              </div>
            )}

            {/* Customer Review Section (Active when delivered or picked up and order details available) */}
            {isCompleted && order && (
              <div className="p-6 bg-[#FDF4DE]/60 border-t border-stone-200">
                <h4 className="text-sm font-bold text-stone-900 mb-1">
                  {t.tracking.reviewTitlePrefix} {store?.name}
                </h4>
                <p className="text-xs text-stone-600 mb-4">
                  {t.tracking.reviewSubtitle}
                </p>

                {reviewSubmitted || existingOrderReview ? (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-[#0F5132] text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#0F5132]" />
                    <span>{t.tracking.reviewAlreadySubmitted}</span>
                  </div>
                ) : !canSubmitVerifiedReview ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs space-y-2">
                    <p className="font-semibold">
                      {t.tracking.reviewAuthRequiredTitle}
                    </p>
                    <p className="text-amber-800">
                      {t.tracking.reviewAuthRequiredDesc}
                    </p>
                    {!firebaseUser && (
                      <button
                        type="button"
                        onClick={() => navigateTo({ type: 'auth', mode: 'login', defaultRole: 'customer' })}
                        className="px-3.5 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl cursor-pointer"
                      >
                        {t.tracking.reviewLoginBtn}
                      </button>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-3 max-w-lg">
                    {reviewError && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                        {reviewError}
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        {t.tracking.ratingLabel}
                      </label>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            className="p-1 hover:scale-110 transition-transform cursor-pointer"
                          >
                            <Star
                              className={`w-6 h-6 ${star <= rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'}`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        {t.tracking.commentLabel}
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder={t.tracking.commentPlaceholder}
                        className="w-full text-xs p-3 bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#0F5132]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow-xs cursor-pointer"
                    >
                      {reviewSubmitting ? t.tracking.publishing : t.tracking.publishReview}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
