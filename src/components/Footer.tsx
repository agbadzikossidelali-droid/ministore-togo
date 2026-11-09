import React from 'react';
import { Heart, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { MOBILE_MONEY_CONFIG, MINISTORE_LOGO_URL } from '../lib/togoData';
import { useStore } from '../context/StoreContext';

export const Footer: React.FC = () => {
  const { navigateTo } = useStore();
  return (
    <footer className="bg-slate-900 text-slate-400 text-xs border-t border-slate-800 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand & Mission */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-3">
              <img
                src={MINISTORE_LOGO_URL}
                alt="Logo MINISTORE Togo"
                className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 shadow-xs shrink-0"
              />
              <span className="text-white font-bold text-base tracking-tight">MINISTORE Togo</span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed max-w-md mb-4">
              La plateforme SaaS e-commerce 100% pensée pour les commerçants togolais à Lomé, Kara, Sokodé, Kpalimé et tout le Togo.
              Créez votre vitrine en quelques minutes, gérez vos stocks et recevez vos commandes directement sur WhatsApp et sur la plateforme.
            </p>
            <div className="flex items-center gap-2 text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-blue-400" />
              <span>Conçu pour le marché togolais · Lomé, Togo</span>
            </div>
          </div>

          {/* Mobile Money Togo Info */}
          <div>
            <h4 className="text-white font-semibold text-xs uppercase tracking-wider mb-3">
              Abonnements & Paiements
            </h4>
            <div className="space-y-2.5">
              <div className="p-2.5 rounded bg-slate-800/80 border border-slate-700/60">
                <div className="flex items-center justify-between text-white font-medium mb-1">
                  <span>Moov Money (Flooz)</span>
                  <span className="font-mono text-[11px] text-blue-400">{MOBILE_MONEY_CONFIG.moov.ussdCode}</span>
                </div>
                <p className="text-[11px] text-slate-400">Validation manuelle des reçus SMS</p>
              </div>

              <div className="p-2.5 rounded bg-slate-800/80 border border-slate-700/60">
                <div className="flex items-center justify-between text-white font-medium mb-1">
                  <span>Yas (Mixx by Togocom)</span>
                  <span className="font-mono text-[11px] text-amber-400">{MOBILE_MONEY_CONFIG.yas.ussdCode}</span>
                </div>
                <p className="text-[11px] text-slate-400">Transferts sécurisés instantanés</p>
              </div>
            </div>
          </div>

          {/* Engagements & Sécurité */}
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
                <span>Paiements clients directs de gré à gré</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Stocks réservés dès confirmation</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Boutique 100% adaptée sur Android</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
          <div>
            © {new Date().getFullYear()} MINISTORE Togo. Tous droits réservés. Monnaie : Franc CFA (XOF).
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-1.5 text-slate-400">
            <button
              type="button"
              onClick={() => navigateTo({ type: 'privacy_policy' })}
              className="hover:text-white transition-colors cursor-pointer text-slate-300 font-medium"
            >
              Politique de confidentialité
            </button>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'data_deletion' })}
              className="hover:text-white transition-colors cursor-pointer text-slate-300 font-medium"
            >
              Suppression des données
            </button>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Sécurité ABAC Firestore</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Support Togocom & Moov</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
