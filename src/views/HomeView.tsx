import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Footprints,
  MapPin,
  MessageCircle,
  Package,
  QrCode,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sparkles,
  Star,
  Store as StoreIcon,
  Truck,
  Users,
  Utensils,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { PRICING_PLANS, SECTORS_LIST, MINISTORE_LOGO_URL } from '../lib/togoData';
import { StoreSector } from '../types';

export const HomeView: React.FC = () => {
  const { isMerchant, openAuthModal } = useAuth();
  const { stores, navigateTo } = useStore();
  const [selectedSector, setSelectedSector] = useState<StoreSector | 'all'>('all');
  const [pricingCycle, setPricingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const filteredStores = selectedSector === 'all'
    ? stores
    : stores.filter((s) => s.sector === selectedSector);

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-900 via-slate-900 to-slate-950 text-white pt-12 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]" />

        <div className="relative max-w-5xl mx-auto text-center space-y-6">
          {/* Official Logo Display */}
          <div className="flex justify-center">
            <div className="relative group">
              <img
                src={MINISTORE_LOGO_URL}
                alt="Logo MINISTORE Togo"
                className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 object-contain rounded-3xl shadow-2xl shadow-blue-500/30 bg-white p-2 border-2 border-white/20 transform group-hover:scale-105 transition-all duration-300"
              />
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-blue-600 text-[10px] font-bold uppercase tracking-wider text-white px-2.5 py-0.5 rounded-full shadow-md whitespace-nowrap">
                Officiel Togo
              </span>
            </div>
          </div>

          {/* Trust badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/20 text-blue-300 text-xs font-semibold backdrop-blur-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>La plateforme SaaS e-commerce 100% pensée pour le Togo</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Créez votre boutique en ligne au Togo et vendez sur <span className="text-blue-400">WhatsApp</span>
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
            Conçue pour les commerçants de Lomé et de l’intérieur : catalogue avec tailles et couleurs,
            gestion automatique des stocks, 0% de commission et abonnements par Moov Flooz & Yas Mixx.
          </p>

          {/* Primary CTAs */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => {
                if (isMerchant) {
                  navigateTo({ type: 'merchant_dashboard' });
                } else {
                  openAuthModal('register', 'merchant');
                }
              }}
              className="w-full sm:w-auto px-6 py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2"
            >
              <StoreIcon className="w-4 h-4" />
              <span>Ouvrir ma boutique gratuite</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                if (stores.length > 0) {
                  navigateTo({ type: 'store_public', slug: stores[0].slug });
                }
              }}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 font-semibold text-sm rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2"
            >
              <Compass className="w-4 h-4 text-blue-400" />
              <span>Explorer les boutiques togolaises</span>
            </button>
          </div>

          {/* Value Highlights */}
          <div className="pt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto text-center border-t border-slate-800/80">
            <div>
              <p className="text-xl sm:text-2xl font-bold font-mono text-white tabular-nums">0 FCFA</p>
              <p className="text-xs text-slate-400">Boutique gratuite à vie</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold font-mono text-white tabular-nums">0%</p>
              <p className="text-xs text-slate-400">Commission sur vos ventes</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-white">Flooz & Mixx</p>
              <p className="text-xs text-slate-400">Abonnements locaux</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-white">30 Jours</p>
              <p className="text-xs text-slate-400">Pilote gratuit offert</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Stores Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
              Marché Togolais
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Boutiques actives sur MINISTORE
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Mode, électronique, artisanat et alimentation à Lomé et dans tout le pays.
            </p>
          </div>

          {/* Sector Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
            <button
              onClick={() => setSelectedSector('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                selectedSector === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Toutes ({stores.length})
            </button>
            {SECTORS_LIST.slice(0, 5).map((sec) => (
              <button
                key={sec.id}
                onClick={() => setSelectedSector(sec.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                  selectedSector === sec.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stores Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredStores.map((store) => (
            <div
              key={store.id}
              onClick={() => navigateTo({ type: 'store_public', slug: store.slug })}
              className="group bg-white rounded-2xl border border-slate-200/90 hover:border-blue-300 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden cursor-pointer flex flex-col"
            >
              {/* Store Banner */}
              <div className="relative h-36 bg-slate-100 overflow-hidden">
                <img
                  src={store.bannerUrl || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80'}
                  alt={store.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />

                {/* Subscription Badge */}
                <div className="absolute top-3 right-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/90 text-slate-800 backdrop-blur-xs">
                    {store.subscription.plan === 'business' ? 'Certifié Pro' : store.subscription.plan === 'starter' ? 'Vérifié' : 'Gratuit'}
                  </span>
                </div>

                {/* City & Neighborhood */}
                <div className="absolute bottom-2.5 left-3 text-white flex items-center gap-1.5 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  <span className="font-medium">{store.city} · {store.neighborhood}</span>
                </div>
              </div>

              {/* Store Details */}
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    {store.name}
                  </h3>
                  <div className="flex items-center gap-1 text-xs text-amber-600 font-semibold shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-500" />
                    <span>{store.metrics.ratingAvg.toFixed(1)}</span>
                    <span className="text-slate-400 text-[10px]">({store.metrics.reviewCount})</span>
                  </div>
                </div>

                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-4">
                  {store.description}
                </p>

                {/* Footer specs */}
                <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5 text-emerald-600 font-medium">
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp disponible</span>
                  </div>
                  <span className="font-semibold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                    Visiter →
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Why MINISTORE Togo Section */}
      <section className="bg-slate-100 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Pensé spécialement pour le commerce togolais
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2">
              Une architecture solide et sans compromis pour éviter les ruptures de stock et booster vos ventes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                <Package className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Gestion automatique des stocks</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Une commande en attente ne bloque pas votre marchandise. Le stock est réservé <strong>dès que vous confirmez</strong> la commande.
                En cas d’annulation ou de refus, les quantités sont immédiatement réapprovisionnées.
              </p>
            </div>

            <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                <MessageCircle className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Commandes WhatsApp & Web</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Vos clients choisissent facilement leurs tailles et couleurs dans le panier, puis peuvent valider soit directement sur MINISTORE,
                soit envoyer le récapitulatif détaillé d'un clic sur votre WhatsApp.
              </p>
            </div>

            <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Paiements Flooz & Mixx</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Réglez facilement vos abonnements via Moov Money (*155#) ou Yas Mixx (*145#) sans carte bancaire internationale.
                Vos ventes, quant à elles, sont encaissées à 100% directement auprès de vos clients sans commission.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
            Tarifs Transparents
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Des forfaits adaptés à chaque commerçant
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 mb-6">
            Chaque boutique dispose de son propre abonnement. 0% de commission sur vos ventes.
          </p>

          {/* Monthly / Yearly Toggle */}
          <div className="inline-flex items-center p-1 bg-slate-200 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setPricingCycle('monthly')}
              className={`px-4 py-1.5 rounded-lg transition-all ${
                pricingCycle === 'monthly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mensuel
            </button>
            <button
              onClick={() => setPricingCycle('yearly')}
              className={`px-4 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                pricingCycle === 'yearly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Annuel</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-bold">
                2 mois offerts
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
          {/* Free Plan */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">{PRICING_PLANS.free.name}</h3>
              <p className="text-xs text-slate-500 mb-4">{PRICING_PLANS.free.tagline}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold font-mono text-slate-900 tabular-nums">0 FCFA</span>
                <span className="text-xs text-slate-500"> / mois</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-600 mb-6">
                {PRICING_PLANS.free.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              onClick={() => {
                if (isMerchant) {
                  navigateTo({ type: 'merchant_dashboard' });
                } else {
                  openAuthModal('register', 'merchant');
                }
              }}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors"
            >
              Commencer Gratuitement
            </button>
          </div>

          {/* Starter Plan (Popular) */}
          <div className="p-6 rounded-2xl bg-white border-2 border-blue-600 shadow-md relative flex flex-col justify-between">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[11px] font-bold px-3 py-0.5 rounded-full uppercase tracking-wider">
              {PRICING_PLANS.starter.badgeText}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{PRICING_PLANS.starter.name}</h3>
              <p className="text-xs text-slate-500 mb-4">{PRICING_PLANS.starter.tagline}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold font-mono text-blue-600 tabular-nums">
                  {pricingCycle === 'monthly' ? '1 500 FCFA' : '15 000 FCFA'}
                </span>
                <span className="text-xs text-slate-500"> / {pricingCycle === 'monthly' ? 'mois' : 'an'}</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-600 mb-6">
                {PRICING_PLANS.starter.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span className="font-medium text-slate-800">{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              onClick={() => {
                if (isMerchant) {
                  navigateTo({ type: 'merchant_dashboard', tab: 'subscription' });
                } else {
                  openAuthModal('register', 'merchant');
                }
              }}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors"
            >
              Choisir l'offre Starter
            </button>
          </div>

          {/* Business Plan */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">{PRICING_PLANS.business.name}</h3>
              <p className="text-xs text-slate-500 mb-4">{PRICING_PLANS.business.tagline}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold font-mono text-slate-900 tabular-nums">
                  {pricingCycle === 'monthly' ? '3 000 FCFA' : '30 000 FCFA'}
                </span>
                <span className="text-xs text-slate-500"> / {pricingCycle === 'monthly' ? 'mois' : 'an'}</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-600 mb-6">
                {PRICING_PLANS.business.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              onClick={() => {
                if (isMerchant) {
                  navigateTo({ type: 'merchant_dashboard', tab: 'subscription' });
                } else {
                  openAuthModal('register', 'merchant');
                }
              }}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors"
            >
              Choisir l'offre Business
            </button>
          </div>
        </div>

        {/* Free Pilot Callout */}
        <div className="mt-8 max-w-3xl mx-auto p-4 rounded-xl bg-blue-50 border border-blue-200 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-blue-900 mb-1">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Programme Pilote 30 Jours Gratuit pour les commerçants togolais</span>
          </div>
          <p className="text-xs text-blue-700">
            Bénéficiez de toutes les fonctionnalités Starter gratuitement pendant 30 jours.
            À l'échéance, votre boutique bascule automatiquement sur l'offre gratuite sans interruption ni frais cachés.
          </p>
        </div>
      </section>
    </div>
  );
};
