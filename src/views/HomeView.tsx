import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  CreditCard,
  MapPin,
  MessageCircle,
  Package,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store as StoreIcon,
  X,
  Zap
} from 'lucide-react';
import { StoreCardGridSkeleton } from '../components/PageSkeleton';
import { ProductCard } from '../components/ProductCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { getPlanAmountXOF } from '../config/pricingPlans';
import { MINISTORE_PAYMENT_CONFIG } from '../config/paymentConfig';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { resolveEffectiveSubscription } from '../lib/subscriptionUtils';
import { auditStoreQuality } from '../lib/storeQuality';
import {
  DEFAULT_STORE_BANNER_URL,
  DEMO_SHOWCASE_STORE_IDS,
  formatXOF,
  MINISTORE_LOGO_URL,
  PRICING_PLANS,
  SECTORS_LIST
} from '../lib/togoData';
import { StoreSector } from '../types';

function buildFaqItems(isPilotPaymentsDisabled: boolean): { q: string; a: string }[] {
  return [
    {
      q: 'Puis-je vraiment ouvrir ma boutique gratuitement sur MINISTORE Togo ?',
      a: 'Oui. Le forfait Gratuit est à 0 FCFA/mois à vie avec jusqu’à 10 produits publiés, votre lien personnalisé (/boutique/votre-nom) et 0% de commission sur vos ventes. En plus, chaque nouvelle boutique bénéficie d’un pilote gratuit de 30 jours avec les fonctionnalités Starter.'
    },
    {
      q: 'Comment mes clients paient-ils leurs commandes ?',
      a: 'MINISTORE Togo ne prélève aucune commission et n’intermédie pas l’argent de vos ventes. Vos clients règlent directement à la livraison ou par transfert Moov Flooz / Yas Mixx directement sur votre propre numéro marchand.'
    },
    {
      q: 'Comment fonctionne la gestion automatique des stocks ?',
      a: 'Lorsqu’un client passe commande, votre stock reste intact tant qu’elle est « En attente ». Dès que vous cliquez sur « Confirmer », les quantités sont automatiquement réservées. Si la commande est annulée ou refusée, le stock est immédiatement restitué.'
    },
    {
      q: 'Comment payer mon abonnement Starter ou Business Pro au Togo ?',
      a: isPilotPaymentsDisabled
        ? 'Les paiements d’abonnements sont désactivés pendant la phase pilote gratuite. Vous pouvez ouvrir et utiliser votre boutique gratuitement sans aucun transfert Mobile Money.'
        : `Dans votre Espace Vendeur > Abonnement, effectuez un transfert vers Moov Money Flooz (*155#, ${MINISTORE_PAYMENT_CONFIG.moov.phoneFormatted}) ou Yas Mixx (*145#, ${MINISTORE_PAYMENT_CONFIG.yas.phoneFormatted}), puis saisissez la référence SMS reçue pour activation.`
    },
    {
      q: 'L’application fonctionne-t-elle sur téléphone Android et avec une connexion lente ?',
      a: 'Oui. MINISTORE Togo est une application web progressive (PWA) légère, installable directement sur votre écran d’accueil Android, iPhone ou ordinateur sans passer par un store lourd, avec prise en charge hors-ligne de base.'
    }
  ];
}

export const HomeView: React.FC = () => {
  const { isMerchant, openAuthModal } = useAuth();
  const {
    stores,
    products,
    navigateTo,
    hasMoreStores,
    isLoadingStores,
    isLoadingMoreStores,
    loadMoreStores,
    serverNowOffsetMs,
    isPilotPaymentsDisabled
  } = useStore();
  const faqItems = buildFaqItems(isPilotPaymentsDisabled);
  const [selectedSector, setSelectedSector] = useState<StoreSector | 'all'>('all');
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [storeSearch, setStoreSearch] = useState<string>('');
  const [pricingCycle, setPricingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const normalizeText = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const sectorLabelById = new Map(SECTORS_LIST.map((s) => [s.id, s.label]));
  const nowMs = Date.now() + serverNowOffsetMs;
  const publicStores = stores.filter((s) => s.isActive);
  const availableCities = Array.from(
    new Set(publicStores.map((s) => (s.city || '').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'fr'));

  const normalizedQuery = normalizeText(storeSearch.trim());
  const hasActiveDirectoryFilter =
    selectedSector !== 'all' || selectedCity !== 'all' || Boolean(normalizedQuery);

  const filteredStores = publicStores
    .filter((s) => {
      if (selectedSector !== 'all' && s.sector !== selectedSector) return false;
      if (selectedCity !== 'all' && (s.city || '').trim().toLowerCase() !== selectedCity.toLowerCase()) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = normalizeText(
        [
          s.name,
          s.description,
          s.city,
          s.neighborhood,
          s.sector,
          sectorLabelById.get(s.sector) || ''
        ].join(' ')
      );
      return haystack.includes(normalizedQuery);
    })
    .slice()
    .sort((a, b) => {
      const effA = resolveEffectiveSubscription(a.subscription, nowMs, a.createdAt);
      const effB = resolveEffectiveSubscription(b.subscription, nowMs, b.createdAt);
      const priorityDiff = Number(effB.priorityListing) - Number(effA.priorityListing);
      if (priorityDiff !== 0) return priorityDiff;
      const qualA = auditStoreQuality(a).priorityScore;
      const qualB = auditStoreQuality(b).priorityScore;
      return qualB - qualA;
    });

  const activeStoresById = new Map(publicStores.map((s) => [s.id, s]));
  const featuredProducts = products
    .filter((p) => p.isPublished && activeStoresById.has(p.storeId))
    .slice(0, 4);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-16 pb-20 bg-[#FCFBF7]">
      {/* Split Editorial Hero Section — Commerce Africain Moderne */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F5132] via-[#0B3D25] to-[#082B1A] text-white">
        <div className="absolute inset-0 opacity-[0.07] togo-hero-dots" aria-hidden="true" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[#FDE047] text-xs font-semibold backdrop-blur-xs">
                <span className="w-2 h-2 rounded-full bg-[#EAB308] animate-pulse" />
                <span>Commerce Africain Moderne · Conçu pour le Togo</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
                Votre boutique togolaise en ligne, connectée à{' '}
                <span className="text-[#EAB308]">WhatsApp</span>
              </h1>

              <p className="max-w-2xl mx-auto lg:mx-0 text-sm sm:text-base text-emerald-100/90 leading-relaxed">
                Publiez vos articles avec tailles, couleurs et photos HD, automatisez vos stocks,
                partagez votre lien ou QR Code à Lomé et dans tout le Togo — avec{' '}
                <strong className="text-white">0% de commission</strong> sur vos ventes.
              </p>

              {/* Primary CTAs */}
              <div className="pt-1 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (isMerchant) {
                      navigateTo({ type: 'merchant_dashboard' });
                    } else {
                      openAuthModal('register', 'merchant');
                    }
                  }}
                  className="w-full sm:w-auto min-h-[46px] px-6 py-3 bg-[#EAB308] hover:bg-yellow-400 text-stone-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-lg shadow-black/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <StoreIcon className="w-4 h-4 shrink-0" />
                  <span>Ouvrir ma boutique gratuite</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('boutiques-togo')}
                  className="w-full sm:w-auto min-h-[46px] px-5 py-3 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm rounded-xl border border-white/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#EAB308] shrink-0" />
                  <span>Explorer les boutiques</span>
                </button>

                <PWAInstallButton variant="card" className="w-full sm:w-auto min-h-[46px]" />
              </div>

              {/* Transparent Guarantees (No fabricated metrics) */}
              <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/15 text-left">
                <div>
                  <p className="text-lg sm:text-xl font-extrabold font-mono text-white tabular-nums">0 FCFA</p>
                  <p className="text-[11px] text-emerald-100/80">Offre gratuite à vie</p>
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-extrabold font-mono text-white tabular-nums">0%</p>
                  <p className="text-[11px] text-emerald-100/80">Commission sur ventes</p>
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-extrabold text-[#FDE047]">Flooz & Mixx</p>
                  <p className="text-[11px] text-emerald-100/80">Abonnements locaux</p>
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-extrabold text-white">30 Jours</p>
                  <p className="text-[11px] text-emerald-100/80">Pilote Starter offert</p>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase Card */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl overflow-hidden border-2 border-white/20 shadow-2xl bg-[#FDF4DE]">
                <img
                  src="/assets/showcase/hero-togo-commerce.jpg"
                  alt="Commerçant togolais présentant sa boutique moderne à Lomé"
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-stone-950/15 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 bg-white/95 backdrop-blur-md rounded-2xl p-3 border border-stone-200 text-stone-900 shadow-lg">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={MINISTORE_LOGO_URL}
                      alt="Logo MINISTORE Togo"
                      className="w-11 h-11 rounded-xl object-contain bg-[#FDF4DE] p-1 border border-stone-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-stone-900 truncate">MINISTORE Togo</p>
                      <p className="text-[11px] text-stone-600 truncate">
                        Catalogue + Stock + Commande WhatsApp
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-[#0F5132] text-white px-2.5 py-1 rounded-lg shrink-0">
                    Officiel TG
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Stores Showcase */}
      <section id="boutiques-togo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
                Marché Togolais
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                Boutiques actives sur MINISTORE
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-1">
                Mode wax, électronique, épicerie fine et artisanat à Lomé et dans tout le pays.
              </p>
            </div>

            {/* Search & City Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Nom, quartier (Agoè, Tokoin)..."
                  aria-label="Rechercher une boutique"
                  className="w-full min-h-[42px] pl-9 pr-8 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132] shadow-2xs"
                />
                {storeSearch && (
                  <button
                    type="button"
                    onClick={() => setStoreSearch('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {availableCities.length > 0 && (
                <div className="relative sm:w-44">
                  <MapPin className="w-4 h-4 text-[#0F5132] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    aria-label="Filtrer par ville"
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-xs font-medium bg-white border border-stone-200 rounded-xl text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30 focus:border-[#0F5132] shadow-2xs cursor-pointer"
                  >
                    <option value="all">Toutes les villes</option>
                    {availableCities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Sector Filter Chips & Active Filter Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedSector('all')}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedSector === 'all'
                    ? 'bg-[#0F5132] text-white shadow-xs'
                    : 'bg-white border border-stone-200 text-stone-700 hover:bg-[#F7F2E8]'
                }`}
              >
                Toutes ({publicStores.length})
              </button>
              {SECTORS_LIST.slice(0, 6).map((sec) => (
                <button
                  type="button"
                  key={sec.id}
                  onClick={() => setSelectedSector(sec.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedSector === sec.id
                      ? 'bg-[#0F5132] text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-700 hover:bg-[#F7F2E8]'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            {hasActiveDirectoryFilter && (
              <div className="flex items-center gap-2.5 text-xs text-stone-500 shrink-0">
                <span>
                  <strong className="text-stone-900 tabular-nums">{filteredStores.length}</strong>{' '}
                  résultat{filteredStores.length > 1 ? 's' : ''}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSector('all');
                    setSelectedCity('all');
                    setStoreSearch('');
                  }}
                  className="text-[#0F5132] font-semibold hover:underline cursor-pointer"
                >
                  Réinitialiser
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Stores Grid */}
        {isLoadingStores && publicStores.length === 0 ? (
          <StoreCardGridSkeleton count={3} />
        ) : filteredStores.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-3">
            <StoreIcon className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="text-sm font-bold text-stone-900">
              {storeSearch.trim() || selectedCity !== 'all'
                ? 'Aucune boutique ne correspond à votre recherche'
                : 'Aucune boutique active dans ce secteur'}
            </p>
            <p className="text-xs text-stone-500">
              Modifiez vos filtres ou lancez votre propre boutique gratuitement dès aujourd’hui.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedSector('all');
                setSelectedCity('all');
                setStoreSearch('');
              }}
              className="px-4 py-2 bg-[#0F5132] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Voir toutes les boutiques
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredStores.map((store) => {
              const effectiveSub = resolveEffectiveSubscription(store.subscription, nowMs, store.createdAt);
              const isDemoStore = DEMO_SHOWCASE_STORE_IDS.has(store.id);
              const badgeLabel =
                effectiveSub.plan === 'business'
                  ? 'Certifié Pro'
                  : effectiveSub.plan === 'starter'
                  ? 'Vérifié'
                  : 'Gratuit';
              return (
                <div
                  key={store.id}
                  onClick={() => navigateTo({ type: 'store_public', slug: store.slug })}
                  className="group bg-white rounded-2xl border border-stone-200/90 hover:border-[#0F5132]/50 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden cursor-pointer flex flex-col"
                >
                  {/* Store Banner */}
                  <div className="relative h-40 bg-[#F7F2E8] overflow-hidden">
                    <img
                      src={store.bannerUrl || DEFAULT_STORE_BANNER_URL}
                      alt={store.name}
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith(DEFAULT_STORE_BANNER_URL)) {
                          e.currentTarget.src = DEFAULT_STORE_BANNER_URL;
                        }
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-stone-950/75 via-transparent to-transparent" />

                    {/* Demo + Subscription Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      {isDemoStore ? (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-[#EAB308] text-stone-950 shadow-xs">
                          Boutique démo
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-white/95 text-stone-800 backdrop-blur-xs">
                        {badgeLabel}
                      </span>
                    </div>

                    {/* City & Neighborhood */}
                    <div className="absolute bottom-2.5 left-3 text-white flex items-center gap-1.5 text-xs">
                      <MapPin className="w-3.5 h-3.5 text-[#EAB308] shrink-0" />
                      <span className="font-medium truncate">
                        {store.city} · {store.neighborhood}
                      </span>
                    </div>
                  </div>

                  {/* Store Details */}
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={store.logoUrl || MINISTORE_LOGO_URL}
                          alt={store.name}
                          onError={(e) => {
                            if (!e.currentTarget.src.endsWith(MINISTORE_LOGO_URL)) {
                              e.currentTarget.src = MINISTORE_LOGO_URL;
                            }
                          }}
                          className="w-9 h-9 rounded-xl object-cover border border-stone-200 bg-[#FDF4DE] shrink-0"
                        />
                        <h3 className="text-base font-bold text-stone-900 group-hover:text-[#0F5132] transition-colors truncate">
                          {store.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-amber-600 font-semibold shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-500" />
                        <span>{store.metrics.ratingAvg.toFixed(1)}</span>
                        <span className="text-stone-400 text-[10px]">({store.metrics.reviewCount})</span>
                      </div>
                    </div>

                    <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed mb-4">
                      {store.description}
                    </p>

                    <div className="mt-auto pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                      <div className="flex items-center gap-1.5 text-[#0F5132] font-medium">
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp disponible</span>
                      </div>
                      <span className="font-bold text-[#0F5132] group-hover:translate-x-0.5 transition-transform">
                        Visiter →
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isLoadingMoreStores && (
          <div className="mt-6">
            <StoreCardGridSkeleton count={3} />
          </div>
        )}

        {hasMoreStores && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={loadMoreStores}
              disabled={isLoadingMoreStores}
              className="min-h-[42px] px-5 py-2.5 bg-white hover:bg-[#F7F2E8] disabled:opacity-60 border border-stone-300 text-stone-800 text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer disabled:cursor-wait"
            >
              {isLoadingMoreStores ? 'Chargement des boutiques...' : 'Charger plus de boutiques'}
            </button>
          </div>
        )}
      </section>

      {/* Featured Products Preview Strip (Quick-View & Cart test directly from Home) */}
      {featuredProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
                Sélection du Catalogue
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                Aperçu rapide des articles disponibles
              </h2>
            </div>
            <span className="text-xs text-stone-500 hidden sm:inline">
              Cliquez sur un article pour voir la fiche détaillée ou commander
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {featuredProducts.map((product) => {
              const parentStore = activeStoresById.get(product.storeId);
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  storeName={parentStore?.name}
                  storeSlug={parentStore?.slug}
                  storeWhatsappNumber={parentStore?.whatsappNumber}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Bento Commerce Showcase Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
            Univers Marchands
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Adapté aux commerces du Togo
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'Mode Wax, Boubous & Maroquinerie',
              desc: 'Gérez vos tailles, longueurs et coloris sans confusion sur WhatsApp.',
              img: '/assets/showcase/showcase-wax-fashion.jpg',
              sector: 'vetements' as StoreSector
            },
            {
              title: 'Téléphones & Électronique à Lomé',
              desc: 'Affichez vos stocks réels en temps réel et évitez les commandes en double.',
              img: '/assets/showcase/showcase-lome-electronics.jpg',
              sector: 'electronique' as StoreSector
            },
            {
              title: 'Alimentation, Épices & Terroir',
              desc: 'Proposez le retrait en boutique ou la livraison par quartier (Tokoin, Agoè, Bè…).',
              img: '/assets/showcase/showcase-togo-terroir.jpg',
              sector: 'alimentation' as StoreSector
            }
          ].map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => {
                setSelectedSector(card.sector);
                scrollToSection('boutiques-togo');
              }}
              className="group relative rounded-2xl overflow-hidden border border-stone-200 text-left aspect-[16/10] shadow-xs hover:shadow-md transition-all cursor-pointer"
            >
              <img
                src={card.img}
                alt={card.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/35 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <h3 className="text-sm sm:text-base font-bold leading-snug">{card.title}</h3>
                <p className="text-xs text-stone-200 mt-1 line-clamp-2">{card.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4-Step Merchant Workflow */}
      <section className="bg-[#F7F2E8] border-y border-stone-200/80 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
              Mise en ligne rapide
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              Comment vendre sur MINISTORE Togo
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-2">
              Quatre étapes concrètes pour transformer votre catalogue WhatsApp en vraie boutique professionnelle.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                title: 'Créez votre boutique',
                desc: 'Choisissez votre nom, votre quartier au Togo et votre numéro WhatsApp de réception.',
                icon: StoreIcon
              },
              {
                step: '02',
                title: 'Publiez vos articles',
                desc: 'Ajoutez vos photos, prix en FCFA, variantes (tailles, couleurs) et quantités en stock.',
                icon: Package
              },
              {
                step: '03',
                title: 'Partagez lien & QR Code',
                desc: 'Diffusez votre lien /boutique/nom dans vos statuts WhatsApp, Facebook ou flyers.',
                icon: QrCode
              },
              {
                step: '04',
                title: 'Confirmez & encaissez',
                desc: 'Validez les commandes pour réserver le stock et encaissez 100% directement.',
                icon: CheckCircle2
              }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-white rounded-2xl p-5 border border-stone-200/90 shadow-2xs flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F5132] flex items-center justify-center border border-emerald-200/70">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-sm font-extrabold text-[#0F5132] bg-[#FDF4DE] px-2.5 py-0.5 rounded-lg border border-amber-200">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-stone-900">{item.title}</h3>
                  <p className="text-xs text-stone-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why MINISTORE Togo + Mobile Money Guide */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 bg-white rounded-2xl border border-stone-200/90 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F5132] flex items-center justify-center mb-4">
              <Package className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-stone-900 mb-2">Gestion automatique des stocks</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Une commande en attente ne bloque pas votre marchandise. Le stock est réservé{' '}
              <strong>dès que vous confirmez</strong>. En cas d’annulation ou de refus, les quantités reviennent aussitôt en rayon.
            </p>
          </div>

          <div className="p-6 bg-white rounded-2xl border border-stone-200/90 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F5132] flex items-center justify-center mb-4">
              <MessageCircle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-stone-900 mb-2">Commandes WhatsApp & Suivi Web</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Chaque commande génère un code unique (ex : <span className="font-mono font-bold">MN-7842</span>)
              pour rassurer l’acheteur et envoyer le récapitulatif complet sur votre WhatsApp.
            </p>
          </div>

          <div className="p-6 bg-white rounded-2xl border border-stone-200/90 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-stone-900 mb-2">Isolation & Sécurité Multi-Boutiques</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Chaque commerçant gère uniquement son catalogue et ses clients. Les prix sont vérifiés côté serveur
              pour empêcher toute manipulation lors de la commande.
            </p>
          </div>
        </div>

        {/* Flooz & Mixx Payment Guide (locked during free pilot) */}
        {isPilotPaymentsDisabled ? (
          <div className="bg-white rounded-3xl border border-emerald-200 p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Phase Pilote Gratuite</span>
                </div>
                <h3 className="text-xl font-extrabold text-stone-900">
                  Paiements d’abonnements désactivés pendant le pilote
                </h3>
                <p className="text-xs text-stone-600 mt-1 max-w-2xl leading-relaxed">
                  Lancez votre boutique en ligne gratuitement (0 FCFA, 0% de commission). Aucun transfert Moov Money (Flooz)
                  ou Yas (Mixx) n’est demandé pour le moment — les forfaits payants seront ouverts à l’issue du pilote.
                </p>
              </div>
              <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-50 text-[#0F5132] border border-emerald-200 self-start shrink-0">
                Accès gratuit actif
              </span>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Paiements Mobiles Locaux</span>
                </div>
                <h3 className="text-xl font-extrabold text-stone-900">
                  Abonnements sans carte bancaire via Flooz & Mixx
                </h3>
                <p className="text-xs text-stone-600 mt-1">
                  Payez uniquement si vous souhaitez passer aux offres Starter ou Business Pro.
                </p>
              </div>
              <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#FDF4DE] text-stone-800 border border-amber-200 self-start">
                Vérification manuelle par référence SMS
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-sky-950">{MINISTORE_PAYMENT_CONFIG.moov.name}</span>
                  <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-sky-600 text-white">
                    {MINISTORE_PAYMENT_CONFIG.moov.ussdCode}
                  </span>
                </div>
                <p className="text-xs text-sky-900">
                  Numéro officiel MINISTORE :{' '}
                  <strong className="font-mono text-sm">{MINISTORE_PAYMENT_CONFIG.moov.phoneFormatted}</strong>
                </p>
                <p className="text-[11px] text-sky-800">
                  Composez *155# → Transfert d’argent → puis reportez la référence SMS dans votre Espace Vendeur.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-amber-950">{MINISTORE_PAYMENT_CONFIG.yas.name}</span>
                  <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#EAB308] text-stone-950">
                    {MINISTORE_PAYMENT_CONFIG.yas.ussdCode}
                  </span>
                </div>
                <p className="text-xs text-amber-900">
                  Numéro officiel MINISTORE :{' '}
                  <strong className="font-mono text-sm">{MINISTORE_PAYMENT_CONFIG.yas.phoneFormatted}</strong>
                </p>
                <p className="text-[11px] text-amber-800">
                  Composez *145# → Transfert d’argent → puis reportez la référence SMS dans votre Espace Vendeur.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Pricing Section */}
      <section id="tarifs-ministore" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
            Tarifs Transparents
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Des forfaits adaptés à chaque commerçant
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 mt-1 mb-6">
            Chaque boutique dispose de son propre abonnement. 0% de commission sur vos ventes.
          </p>

          {/* Monthly / Yearly Toggle */}
          <div className="inline-flex items-center p-1 bg-stone-200/80 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPricingCycle('monthly')}
              className={`min-h-[36px] px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
                pricingCycle === 'monthly'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Mensuel
            </button>
            <button
              type="button"
              onClick={() => setPricingCycle('yearly')}
              className={`min-h-[36px] px-4 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                pricingCycle === 'yearly'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>Annuel</span>
              <span className="text-[10px] bg-emerald-100 text-[#0F5132] px-1.5 py-0.5 rounded font-bold">
                2 mois offerts
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
          {/* Free Plan */}
          <div className="p-6 rounded-2xl bg-white border border-stone-200 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-stone-900">{PRICING_PLANS.free.name}</h3>
              <p className="text-xs text-stone-500 mb-4">{PRICING_PLANS.free.tagline}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold font-mono text-stone-900 tabular-nums">0 FCFA</span>
                <span className="text-xs text-stone-500"> / mois</span>
              </div>
              <ul className="space-y-2.5 text-xs text-stone-600 mb-6">
                {PRICING_PLANS.free.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isMerchant) {
                  navigateTo({ type: 'merchant_dashboard' });
                } else {
                  openAuthModal('register', 'merchant');
                }
              }}
              className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl border border-stone-300 text-stone-800 hover:bg-[#F7F2E8] transition-colors cursor-pointer"
            >
              Commencer Gratuitement
            </button>
          </div>

          {/* Starter Plan (Popular) */}
          <div className="p-6 rounded-2xl bg-white border-2 border-[#0F5132] shadow-md relative flex flex-col justify-between">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#EAB308] text-stone-950 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
              {PRICING_PLANS.starter.badgeText}
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-900">{PRICING_PLANS.starter.name}</h3>
              <p className="text-xs text-stone-500 mb-4">{PRICING_PLANS.starter.tagline}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold font-mono text-[#0F5132] tabular-nums">
                  {formatXOF(getPlanAmountXOF('starter', pricingCycle))}
                </span>
                <span className="text-xs text-stone-500"> / {pricingCycle === 'monthly' ? 'mois' : 'an'}</span>
              </div>
              <ul className="space-y-2.5 text-xs text-stone-600 mb-6">
                {PRICING_PLANS.starter.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                    <span className="font-medium text-stone-800">{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
            {isPilotPaymentsDisabled ? (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl bg-stone-200 text-stone-500 cursor-not-allowed"
              >
                Paiements désactivés (Pilote)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isMerchant) {
                    navigateTo({ type: 'merchant_dashboard', tab: 'subscription' });
                  } else {
                    openAuthModal('register', 'merchant');
                  }
                }}
                className="w-full min-h-[42px] py-2.5 px-4 text-xs font-bold rounded-xl bg-[#0F5132] hover:bg-[#0A3822] text-white shadow-xs transition-colors cursor-pointer"
              >
                Choisir l’offre Starter
              </button>
            )}
          </div>

          {/* Business Plan */}
          <div className="p-6 rounded-2xl bg-white border border-stone-200 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-stone-900">{PRICING_PLANS.business.name}</h3>
              <p className="text-xs text-stone-500 mb-4">{PRICING_PLANS.business.tagline}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold font-mono text-stone-900 tabular-nums">
                  {formatXOF(getPlanAmountXOF('business', pricingCycle))}
                </span>
                <span className="text-xs text-stone-500"> / {pricingCycle === 'monthly' ? 'mois' : 'an'}</span>
              </div>
              <ul className="space-y-2.5 text-xs text-stone-600 mb-6">
                {PRICING_PLANS.business.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
            {isPilotPaymentsDisabled ? (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl bg-stone-100 border border-stone-200 text-stone-500 cursor-not-allowed"
              >
                Paiements désactivés (Pilote)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isMerchant) {
                    navigateTo({ type: 'merchant_dashboard', tab: 'subscription' });
                  } else {
                    openAuthModal('register', 'merchant');
                  }
                }}
                className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl border border-stone-300 text-stone-800 hover:bg-[#F7F2E8] transition-colors cursor-pointer"
              >
                Choisir l’offre Business Pro
              </button>
            )}
          </div>
        </div>

        {/* Free Pilot Callout */}
        <div className="mt-8 max-w-3xl mx-auto p-5 rounded-2xl bg-[#FDF4DE] border border-amber-200 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-extrabold text-stone-900 mb-1">
            <Sparkles className="w-4 h-4 text-[#0F5132]" />
            <span>Programme Pilote 30 Jours Gratuit pour les commerçants togolais</span>
          </div>
          <p className="text-xs text-stone-700 leading-relaxed">
            Bénéficiez de toutes les fonctionnalités Starter gratuitement pendant 30 jours.
            À l’échéance, votre boutique bascule automatiquement sur l’offre gratuite sans interruption ni frais cachés.
          </p>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0F5132] mb-1">
            Questions fréquentes
          </div>
          <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight">
            Tout savoir avant de lancer votre vitrine
          </h2>
        </div>

        <div className="space-y-3">
          {faqItems.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={item.q}
                className="bg-white rounded-2xl border border-stone-200 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full min-h-[52px] px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FCFBF7] transition-colors cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span className="text-xs sm:text-sm font-bold text-stone-900">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#0F5132] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
