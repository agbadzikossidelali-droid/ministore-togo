import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, MessageCircle, QrCode, X } from 'lucide-react';
import { Store } from '../types';

interface QRModalProps {
  store: Store;
  isOpen: boolean;
  onClose: () => void;
}

export const QRModal: React.FC<QRModalProps> = ({ store, isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState(false);

  const storeUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/boutique/${store.slug}` : `/boutique/${store.slug}`;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setQrError(false);

    QRCode.toDataURL(storeUrl, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, storeUrl]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(storeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qrcode-${store.slug}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `🛍️ Visitez ma boutique en ligne *${store.name}* sur MINISTORE Togo :\n👉 ${storeUrl}\n\nCommandez facilement vos articles en livraison ou en retrait à ${store.city} !`
    );
    const url = `https://wa.me/?text=${text}`;
    try {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      window.location.href = url;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div onClick={onClose} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center z-10 border border-slate-200">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 bg-emerald-50 text-[#0F5132] rounded-xl flex items-center justify-center mx-auto mb-3 border border-emerald-200">
          <QrCode className="w-6 h-6" />
        </div>

        <h3 className="text-base font-bold text-stone-900 mb-1">{store.name}</h3>
        <p className="text-xs text-stone-500 mb-4">
          QR Code officiel généré localement pour vitrine, flyers et emballages
        </p>

        {/* QR Code Container (100% local, zero external API calls) */}
        <div className="p-4 bg-white border border-stone-200 rounded-xl shadow-xs inline-block mb-4">
          {qrError ? (
            <div className="w-48 h-48 flex items-center justify-center text-xs text-stone-500 px-3">
              Impossible de générer le QR Code. Utilisez le bouton Copier le lien ci-dessous.
            </div>
          ) : qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code ${store.name}`}
              className="w-48 h-48 mx-auto rounded-sm"
            />
          ) : (
            <div className="w-48 h-48 flex items-center justify-center">
              <div className="w-7 h-7 border-2 border-[#0F5132] border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          <p className="text-[10px] text-stone-400 mt-2 font-mono">
            /boutique/{store.slug}
          </p>
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={!qrDataUrl}
            className="w-full py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-[#0F5132] border border-emerald-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Télécharger le QR Code (PNG)</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#0F5132]" />
                <span className="text-[#0F5132]">Lien copié dans le presse-papier !</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-stone-600" />
                <span>Copier le lien public</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="w-full py-2.5 px-3 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Partager sur WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};
