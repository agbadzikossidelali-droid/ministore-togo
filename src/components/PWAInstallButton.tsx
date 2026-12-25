import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { MINISTORE_LOGO_URL } from '../lib/togoData';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card' | 'menu';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  className = ''
}) => {
  const { showInstallButton, isInstalling, promptInstall } = usePWAInstall();
  const { t } = useLanguage();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (!showInstallButton) return null;

  const handleClick = async () => {
    const outcome = await promptInstall();
    if (outcome === 'ios' || outcome === 'unavailable') {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={handleClick}
          disabled={isInstalling}
          className={`w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold text-[#0F5132] bg-emerald-50 hover:bg-emerald-100 flex items-center gap-2.5 transition-colors cursor-pointer ${className}`}
        >
          <Download className="w-4 h-4 text-[#0F5132] shrink-0" />
          <span>{isInstalling ? t.pwa.installing : t.pwa.installApp}</span>
        </button>
      ) : variant === 'card' ? (
        <button
          type="button"
          onClick={handleClick}
          disabled={isInstalling}
          className={`min-h-[44px] px-4 py-2.5 bg-[#EAB308] hover:bg-yellow-400 text-stone-950 font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${className}`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{isInstalling ? t.pwa.installing : t.pwa.installFull}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          disabled={isInstalling}
          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] border border-emerald-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${className}`}
          title={t.pwa.installTitle}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">{isInstalling ? t.pwa.installing : t.pwa.installShort}</span>
        </button>
      )}

      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowIosGuide(false)}
            className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs"
          />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 z-10 border border-stone-200 space-y-4">
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="absolute top-3.5 right-3.5 p-2 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 cursor-pointer"
              aria-label={t.common.close}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <img
                src={MINISTORE_LOGO_URL}
                alt="MINISTORE Togo"
                className="w-12 h-12 rounded-xl object-contain bg-[#FDF4DE] p-1 border border-stone-200 shrink-0"
              />
              <div>
                <h3 className="text-sm font-bold text-stone-900">{t.pwa.iosTitle}</h3>
                <p className="text-xs text-stone-500">{t.pwa.iosSubtitle}</p>
              </div>
            </div>

            <ol className="space-y-3 text-xs text-stone-700 bg-[#FCFBF7] p-4 rounded-xl border border-stone-200">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#0F5132] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Appuyez sur l’icône <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline text-[#0F5132]" /> Partager</strong> en bas de Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#0F5132] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Faites défiler et choisissez <strong className="inline-flex items-center gap-1"><PlusSquare className="w-3.5 h-3.5 inline text-[#0F5132]" /> Sur l’écran d’accueil</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#0F5132] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>Confirmez en appuyant sur <strong>Ajouter</strong>.</span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full min-h-[44px] py-2.5 px-4 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {t.pwa.understood}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
