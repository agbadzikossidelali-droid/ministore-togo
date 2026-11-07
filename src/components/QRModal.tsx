import React, { useState } from 'react';
import { Check, Copy, Download, MessageCircle, QrCode, X } from 'lucide-react';
import { Store } from '../types';

interface QRModalProps {
  store: Store;
  isOpen: boolean;
  onClose: () => void;
}

export const QRModal: React.FC<QRModalProps> = ({ store, isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const storeUrl = `${window.location.origin}/boutique/${store.slug}`;

  // SVG QR Code generator representation for high quality printable output
  const qrSvgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(storeUrl)}&color=0f172a&bgcolor=ffffff&qzone=2`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(storeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `🛍️ Visitez ma boutique en ligne *${store.name}* sur MINISTORE Togo :\n👉 ${storeUrl}\n\nCommandez facilement vos articles en livraison ou en retrait à ${store.city} !`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div onClick={onClose} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center z-10 border border-slate-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mx-auto mb-3">
          <QrCode className="w-6 h-6" />
        </div>

        <h3 className="text-base font-bold text-slate-900 mb-1">{store.name}</h3>
        <p className="text-xs text-slate-500 mb-4">
          QR Code officiel pour vitrine, flyers et emballages
        </p>

        {/* QR Code Container */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs inline-block mb-4">
          <img
            src={qrSvgUrl}
            alt={`QR Code ${store.name}`}
            className="w-48 h-48 mx-auto"
            loading="eager"
          />
          <p className="text-[10px] text-slate-400 mt-2 font-mono">
            /boutique/{store.slug}
          </p>
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <button
            onClick={handleCopyLink}
            className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">Lien copié dans le presse-papier !</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-600" />
                <span>Copier le lien public</span>
              </>
            )}
          </button>

          <button
            onClick={handleShareWhatsApp}
            className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Partager sur WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};
