import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { MessageCircle, Printer, X } from 'lucide-react';
import type { Order, Store } from '../types';
import { formatXOF, MINISTORE_LOGO_URL } from '../lib/togoData';
import { openWhatsAppChat } from '../lib/whatsapp';

interface OrderReceiptModalProps {
  order: Order | null;
  store: Store;
  onClose: () => void;
}

const STATUS_LABEL_FR: Record<Order['status'], string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  preparing: 'En préparation',
  ready: 'Prête',
  delivered: 'Livrée',
  picked_up: 'Retirée',
  cancelled: 'Annulée',
  rejected: 'Refusée'
};

export const OrderReceiptModal: React.FC<OrderReceiptModalProps> = ({ order, store, onClose }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const trackingUrl =
    order && typeof window !== 'undefined'
      ? `${window.location.origin}/suivi/${encodeURIComponent(order.orderCode)}`
      : '';

  useEffect(() => {
    if (!order || !trackingUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(trackingUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#0F5132', light: '#FFFFFF' }
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [order, trackingUrl]);

  if (!order) return null;

  const formattedDate = new Date(order.createdAt).toLocaleString('fr-TG', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const handlePrint = () => {
    window.print();
  };

  const handleSendWhatsApp = () => {
    const lines = [
      `REÇU DE COMMANDE — ${store.name.toUpperCase()}`,
      `Référence : #${order.orderCode}`,
      `Statut : ${STATUS_LABEL_FR[order.status]}`,
      `Client : ${order.customerInfo.fullName}`,
      '',
      ...order.items.map(
        (i) =>
          `• ${i.quantity}x ${i.title}${i.variantLabel ? ` (${i.variantLabel})` : ''} : ${formatXOF(i.totalPriceXOF)}`
      ),
      '',
      `Sous-total : ${formatXOF(order.subtotalXOF)}`,
      order.discountXOF && order.discountXOF > 0
        ? `Remise${order.promoCode ? ` (${order.promoCode})` : ''} : -${formatXOF(order.discountXOF)}`
        : null,
      `Livraison : ${order.deliveryFeeXOF > 0 ? formatXOF(order.deliveryFeeXOF) : 'Gratuite'}`,
      `TOTAL : ${formatXOF(order.totalXOF)}`,
      '',
      `Suivi en direct : ${trackingUrl}`
    ].filter((line): line is string => line !== null);

    openWhatsAppChat(order.customerInfo.phone, lines.join('\n'));
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 receipt-print-backdrop">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs print:hidden"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden z-10 max-h-[92vh] flex flex-col receipt-print-sheet">
        {/* Modal Toolbar (hidden when printing) */}
        <div className="px-5 py-3.5 bg-[#FCFBF7] border-b border-stone-200 flex items-center justify-between gap-2 print:hidden">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-stone-900 truncate">
              Bon de commande #{order.orderCode}
            </h3>
            <p className="text-[11px] text-stone-500">Prêt à imprimer en PDF ou envoyer sur WhatsApp</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 cursor-pointer"
            aria-label="Fermer le reçu"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-stone-800 print:overflow-visible">
          {/* Header with store brand */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-200">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={store.logoUrl || MINISTORE_LOGO_URL}
                alt={store.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-stone-200 shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-stone-900 truncate">{store.name}</h2>
                <p className="text-xs text-stone-500">
                  {store.city} ({store.neighborhood})
                </p>
                <p className="text-xs text-stone-500 font-mono tabular-nums">{store.whatsappNumber}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] font-semibold text-stone-500">Reçu de commande</p>
              <p className="text-base font-mono font-extrabold text-[#0F5132] tabular-nums">
                #{order.orderCode}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">{formattedDate}</p>
            </div>
          </div>

          {/* Customer & Delivery Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pb-4 border-b border-stone-100">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-stone-500">Client</p>
              <p className="font-bold text-stone-900">{order.customerInfo.fullName}</p>
              <p className="font-mono text-stone-600 tabular-nums">{order.customerInfo.phone}</p>
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="text-[11px] font-semibold text-stone-500">
                {order.deliveryMode === 'delivery' ? 'Livraison à domicile' : 'Retrait en boutique'}
              </p>
              <p className="font-semibold text-stone-900">
                {order.customerInfo.city} · {order.customerInfo.neighborhood}
              </p>
              {order.customerInfo.deliveryAddress && (
                <p className="text-stone-600">{order.customerInfo.deliveryAddress}</p>
              )}
              <p className="text-[11px] font-semibold text-[#0F5132]">
                Statut : {STATUS_LABEL_FR[order.status]}
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="py-2 text-left font-semibold">Article</th>
                  <th className="py-2 text-center font-semibold w-12">Qté</th>
                  <th className="py-2 text-right font-semibold w-24">P.U.</th>
                  <th className="py-2 text-right font-semibold w-24">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-2.5 pr-2">
                      <p className="font-semibold text-stone-900">{item.title}</p>
                      {item.variantLabel && (
                        <p className="text-[11px] text-stone-500">{item.variantLabel}</p>
                      )}
                    </td>
                    <td className="py-2.5 text-center font-mono tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 text-right font-mono text-stone-600 tabular-nums whitespace-nowrap">
                      {formatXOF(item.unitPriceXOF)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-stone-900 tabular-nums whitespace-nowrap">
                      {formatXOF(item.totalPriceXOF)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="pt-3 border-t border-stone-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>Sous-total articles</span>
              <span className="font-mono tabular-nums">{formatXOF(order.subtotalXOF)}</span>
            </div>
            {order.discountXOF && order.discountXOF > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Remise promo{order.promoCode ? ` (${order.promoCode})` : ''}</span>
                <span className="font-mono tabular-nums">-{formatXOF(order.discountXOF)}</span>
              </div>
            )}
            <div className="flex justify-between text-stone-600">
              <span>Frais de livraison</span>
              <span className="font-mono tabular-nums">
                {order.deliveryFeeXOF > 0 ? formatXOF(order.deliveryFeeXOF) : 'Gratuit'}
              </span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-stone-900 pt-2 border-t border-stone-200">
              <span>Total à payer</span>
              <span className="font-mono text-base text-[#0F5132] tabular-nums">
                {formatXOF(order.totalXOF)}
              </span>
            </div>
          </div>

          {/* Tracking QR Code */}
          <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
            <div className="space-y-1 text-xs min-w-0">
              <p className="font-bold text-stone-900">Suivi en direct de votre colis</p>
              <p className="text-[11px] text-stone-500 leading-relaxed">
                Scannez ce QR Code ou visitez le lien de suivi avec la référence{' '}
                <strong className="font-mono text-stone-800">{order.orderCode}</strong>.
              </p>
              <p className="text-[10px] font-mono text-stone-400 truncate">{trackingUrl}</p>
            </div>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR Code suivi commande ${order.orderCode}`}
                className="w-20 h-20 rounded-lg border border-stone-200 p-1 bg-white shrink-0"
              />
            )}
          </div>

          <p className="text-[10px] text-center text-stone-400 pt-2">
            Merci pour votre confiance — {store.name} · Propulsé par MINISTORE Togo
          </p>
        </div>

        {/* Footer Actions (hidden when printing) */}
        <div className="px-5 py-3.5 bg-[#FCFBF7] border-t border-stone-200 flex flex-wrap items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={handleSendWhatsApp}
            className="px-3.5 py-2 bg-[#E9F5EE] hover:bg-[#d5eddf] text-[#0F5132] text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Envoyer au client</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimer / PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
