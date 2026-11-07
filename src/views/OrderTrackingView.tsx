import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Package,
  Search,
  Star,
  Store,
  Truck,
  XCircle
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatXOF, MINISTORE_LOGO_URL } from '../lib/togoData';
import { openWhatsAppChat } from '../lib/whatsapp';
import { OrderStatus } from '../types';

interface OrderTrackingViewProps {
  orderCode?: string;
}

const ORDER_STEPS: { status: OrderStatus; label: string; desc: string }[] = [
  { status: 'pending', label: 'En attente', desc: 'Reçue par le commerçant' },
  { status: 'confirmed', label: 'Confirmée', desc: 'Stock réservé pour vous' },
  { status: 'preparing', label: 'En préparation', desc: 'Articles en cours d’emballage' },
  { status: 'ready', label: 'Prête', desc: 'Prête pour départ ou retrait' },
  { status: 'delivered', label: 'Livrée / Récupérée', desc: 'Colis remis avec succès' }
];

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({ orderCode: initialCode }) => {
  const { orders, stores, addReview, navigateTo } = useStore();
  const [searchInput, setSearchInput] = useState(initialCode || 'MN-7842');
  const [searchedCode, setSearchedCode] = useState(initialCode || 'MN-7842');

  // Review Form state
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const order = orders.find((o) => o.orderCode.toLowerCase() === searchedCode.toLowerCase());
  const store = order ? stores.find((s) => s.id === order.storeId) : undefined;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSearchedCode(searchInput.trim());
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

  const isFailed = order?.status === 'cancelled' || order?.status === 'rejected';
  const currentStepIdx = order ? getStepIndex(order.status) : 0;
  const isCompleted = order?.status === 'delivered' || order?.status === 'picked_up';

  const handleWhatsAppInquiry = () => {
    if (!order || !store?.whatsappNumber) return;
    const msg = `Bonjour *${store.name}*, je vous contacte au sujet de ma commande *#${order.orderCode}* sur MINISTORE. Pouvez-vous me donner des nouvelles de l'acheminement ?`;
    openWhatsAppChat(store.whatsappNumber, msg);
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !reviewComment.trim()) return;

    addReview({
      storeId: order.storeId,
      orderId: order.id,
      orderCode: order.orderCode,
      customerName: order.customerInfo.fullName,
      rating,
      comment: reviewComment.trim()
    });

    setReviewSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header & Search */}
        <div className="text-center space-y-3">
          <img
            src={MINISTORE_LOGO_URL}
            alt="Logo MINISTORE Togo"
            className="w-14 h-14 object-contain rounded-2xl mx-auto shadow-md"
          />
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Suivi de Commande en Ligne
          </h1>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Entrez votre référence reçue par SMS ou WhatsApp (ex: <strong>MN-7842</strong>) pour connaître l’état de préparation et de livraison au Togo.
          </p>

          <form onSubmit={handleSearch} className="max-w-md mx-auto flex gap-2 pt-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Ex: MN-7842"
                className="w-full text-xs font-mono font-semibold uppercase px-3 py-2.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-2xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-xs"
            >
              <Search className="w-4 h-4" />
              <span>Vérifier</span>
            </button>
          </form>
        </div>

        {/* Order Details Card */}
        {!order ? (
          <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-800">Aucune commande trouvée pour "{searchedCode}"</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Vérifiez le numéro de commande saisi ou contactez directement le commerçant sur WhatsApp.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Order Top Bar */}
            <div className="p-5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-mono font-bold tracking-tight text-white">
                    #{order.orderCode}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-blue-500/30 text-blue-300 font-medium">
                    {store?.name || 'Boutique'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Passée le {new Date(order.createdAt).toLocaleDateString('fr-TG', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>

              {store?.whatsappNumber && (
                <button
                  onClick={handleWhatsAppInquiry}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Contacter le vendeur</span>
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
                      Commande {order.status === 'cancelled' ? 'Annulée' : 'Refusée'}
                    </h4>
                    <p className="text-xs text-rose-700 mt-0.5">
                      {order.rejectionReason || 'Le commerçant ou le client a annulé cette commande. Le stock a été restitué.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">
                    <span>Progression de la commande</span>
                    <span className="text-blue-600 font-bold">
                      {ORDER_STEPS[currentStepIdx]?.label || order.status}
                    </span>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="grid grid-cols-5 gap-2">
                    {ORDER_STEPS.map((step, idx) => {
                      const isPast = idx < currentStepIdx;
                      const isCurrent = idx === currentStepIdx;

                      return (
                        <div key={step.status} className="flex flex-col items-center text-center">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                              isPast
                                ? 'bg-emerald-600 text-white'
                                : isCurrent
                                ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {isPast ? <Check className="w-4 h-4" /> : idx + 1}
                          </div>
                          <span
                            className={`text-[11px] font-semibold mt-2 line-clamp-1 ${
                              isCurrent ? 'text-blue-700 font-bold' : isPast ? 'text-slate-800' : 'text-slate-400'
                            }`}
                          >
                            {step.label}
                          </span>
                          <span className="hidden sm:inline text-[10px] text-slate-400 mt-0.5">
                            {step.desc}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Content Details: Items + Delivery info */}
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Items List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Articles commandés ({order.items.length})
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between text-xs gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                        {item.variantLabel && (
                          <p className="text-[11px] text-slate-500">{item.variantLabel}</p>
                        )}
                        <p className="text-[11px] text-slate-400">Qté : {item.quantity}</p>
                      </div>
                      <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                        {formatXOF(item.totalPriceXOF)}
                      </span>
                    </div>
                  ))}
                  <div className="p-3 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>Total à payer</span>
                    <span className="font-mono text-base text-blue-700 tabular-nums">
                      {formatXOF(order.totalXOF)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Delivery Info */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Coordonnées & Réception
                </h4>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
                  <div>
                    <span className="text-slate-400 text-[11px]">Destinataire :</span>
                    <p className="font-semibold text-slate-900">{order.customerInfo.fullName}</p>
                    <p className="text-slate-600 font-mono">{order.customerInfo.phone}</p>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[11px]">Mode :</span>
                    <p className="font-semibold text-slate-900">
                      {order.deliveryMode === 'delivery' ? 'Livraison à domicile/bureau' : 'Retrait en boutique'}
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
                      <span className="text-slate-400 text-[11px]">Note :</span>
                      <p className="text-slate-600 italic">"{order.customerInfo.notes}"</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Review Section (Active when delivered or picked up) */}
            {isCompleted && (
              <div className="p-6 bg-blue-50/50 border-t border-slate-200">
                <h4 className="text-sm font-bold text-slate-900 mb-1">
                  Votre avis sur cette commande chez {store?.name}
                </h4>
                <p className="text-xs text-slate-600 mb-4">
                  Votre commande a été livrée ! Donnez votre avis vérifié pour aider les autres acheteurs au Togo.
                </p>

                {reviewSubmitted ? (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>Merci beaucoup ! Votre évaluation a été publiée avec succès sur la boutique.</span>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-3 max-w-lg">
                    {/* 5-Star Selector */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Note sur 5 étoiles :
                      </label>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            className="p-1 hover:scale-110 transition-transform"
                          >
                            <Star
                              className={`w-6 h-6 ${star <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Votre commentaire :
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Qualité des articles, rapidité de livraison, accueil du vendeur..."
                        className="w-full text-xs p-3 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
                      />
                    </div>

                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
                    >
                      Publier mon avis vérifié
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
