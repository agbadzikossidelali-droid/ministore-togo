import React from 'react';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MINISTORE_LOGO_URL, MOBILE_MONEY_CONFIG } from '../lib/togoData';

export const Footer: React.FC = () => {
  const { navigateTo } = useStore();
  return (
    <footer className="bg-[#0B291B] text-stone-300 text-xs mt-16">
      <div className="h-1 w-full togo-woven-accent" aria-hidden="true" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand & Real Contact */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src={MINISTORE_LOGO_URL}
                alt="Logo MINISTORE Togo"
                className="w-9 h-9 object-contain rounded-xl bg-[#FDF4DE] p-0.5 shadow-xs shrink-0"
              />
              <div>
                <span className="text-white font-bold text-base tracking-tight block leading-tight">
                  MINISTORE Togo
                </span>
                <span className="text-[11px] text-[#EAB308] font-medium">
                  Le commerce togolais en ligne, simple et direct
                </span>
              </div>
            </div>
            <p className="text-stone-300/90 text-xs leading-relaxed max-w-md">
              Plateforme multi-boutiques conçue pour les commerçants de Lomé, Kara, Sokodé, Kpalimé et de tout le Togo.
              Créez votre catalogue, réservez vos stocks dès confirmation et recevez vos commandes sur WhatsApp ou sur le web.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-stone-300 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#EAB308]" />
                <span>Lomé, Togo</span>
              </span>
              <a
                href="mailto:agbadzikossidelali@gmail.com"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#EAB308]" />
                <span>agbadzikossidelali@gmail.com</span>
              </a>
              <a
                href="tel:+22897965138"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-mono"
              >
                <Phone className="w-3.5 h-3.5 text-[#EAB308]" />
                <span>+228 97 96 51 38</span>
              </a>
            </div>
          </div>

          {/* Mobile Money Togo Info */}
          <div>
            <h4 className="text-white font-semibold text-xs uppercase tracking-wider mb-3">
              Abonnements Flooz & Mixx
            </h4>
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center justify-between text-white font-medium mb-0.5">
                  <span>Moov Money (Flooz)</span>
                  <span className="font-mono text-[11px] text-[#EAB308]">{MOBILE_MONEY_CONFIG.moov.ussdCode}</span>
                </div>
                <p className="text-[11px] font-mono text-stone-300">{MOBILE_MONEY_CONFIG.moov.officialMerchantNumber}</p>
              </div>

              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center justify-between text-white font-medium mb-0.5">
                  <span>Yas (Mixx by Yas)</span>
                  <span className="font-mono text-[11px] text-[#EAB308]">{MOBILE_MONEY_CONFIG.yas.ussdCode}</span>
                </div>
                <p className="text-[11px] font-mono text-stone-300">{MOBILE_MONEY_CONFIG.yas.officialMerchantNumber}</p>
              </div>
            </div>
          </div>

          {/* Engagements & Navigation */}
          <div>
            <h4 className="text-white font-semibold text-xs uppercase tracking-wider mb-3">
              Garanties MINISTORE
            </h4>
            <ul className="space-y-2 text-xs">
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>0% de commission sur vos ventes</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Paiements clients directs au vendeur</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Stocks réservés dès confirmation</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Web installable (PWA) & Android</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-stone-400">
          <div>
            © {new Date().getFullYear()} MINISTORE Togo. Monnaie : Franc CFA (XOF).
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-1.5">
            <button
              type="button"
              onClick={() => navigateTo({ type: 'order_tracking', orderCode: '' })}
              className="hover:text-white transition-colors cursor-pointer text-stone-200 font-medium"
            >
              Suivre une commande
            </button>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'privacy_policy' })}
              className="hover:text-white transition-colors cursor-pointer text-stone-200 font-medium"
            >
              Politique de confidentialité
            </button>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'data_deletion' })}
              className="hover:text-white transition-colors cursor-pointer text-stone-200 font-medium"
            >
              Suppression des données
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
