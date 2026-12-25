import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  CreditCard,
  Heart,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store as StoreIcon,
  User,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { resolveEffectiveSubscription } from '../lib/subscriptionUtils';
import { MINISTORE_LOGO_URL } from '../lib/togoData';
import { UserRole } from '../types';
import { CategoryMegaMenu } from './CategoryMegaMenu';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';

export const Navbar: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    isMerchant,
    loginAs,
    logout,
    firebaseUser,
    openAuthModal
  } = useAuth();
  const {
    activeView,
    navigateTo,
    cartCount,
    setIsCartOpen,
    wishlist,
    setIsWishlistOpen,
    stores,
    activeMerchantStore,
    setActiveMerchantStoreId,
    serverNowOffsetMs,
    marketSearchQuery,
    setMarketSearchQuery,
    marketSearchMode,
    setMarketSearchMode,
    marketCity,
    setMarketCity,
    marketVerifiedOnly,
    setMarketVerifiedOnly,
    setMarketSector,
    isCategoryMenuOpen,
    setIsCategoryMenuOpen
  } = useStore();
  const { t } = useLanguage();
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showStoreSwitcher, setShowStoreSwitcher] = useState(false);

  const availableCities = useMemo(
    () =>
      Array.from(
        new Set(
          stores
            .filter((s) => s.isActive)
            .map((s) => (s.city || '').trim())
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b, 'fr')),
    [stores]
  );

  const handleSwitchRole = (role: UserRole) => {
    loginAs(role);
    setShowAccountMenu(false);
    if (role === 'admin') {
      navigateTo({ type: 'admin_dashboard' });
    } else if (role === 'merchant') {
      navigateTo({ type: 'merchant_dashboard' });
    } else {
      navigateTo({ type: 'home', section: 'market' });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsCategoryMenuOpen(false);
    navigateTo({
      type: 'home',
      section: marketSearchMode === 'stores' ? 'stores' : 'market'
    });
  };

  const handleToggleVerified = () => {
    const isOnStores = activeView.type === 'home' && activeView.section === 'stores';
    const next = isOnStores ? !marketVerifiedOnly : true;
    setMarketVerifiedOnly(next);
    navigateTo({ type: 'home', section: 'stores' });
  };

  const handleNewArrivals = () => {
    setMarketSector('all');
    setMarketVerifiedOnly(false);
    setMarketSearchQuery('');
    setMarketSearchMode('products');
    navigateTo({ type: 'home', section: 'market' });
    window.setTimeout(() => {
      document.getElementById('catalogue-produits')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 60);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/98 backdrop-blur-md border-b border-stone-200/90">
        <div className="h-1 w-full togo-woven-accent" aria-hidden="true" />

        {/* ROW 1 — Alibaba-Style Main Header Bar */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2.5 sm:gap-4">
          {/* Left: Mobile Categories (☰) + Brand Mark */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setIsCategoryMenuOpen(!isCategoryMenuOpen)}
              className={`min-w-[40px] min-h-[40px] px-2 flex items-center justify-center gap-1.5 rounded-xl transition-colors cursor-pointer ${
                isCategoryMenuOpen
                  ? 'bg-emerald-50 text-[#0F5132]'
                  : 'text-stone-800 hover:bg-stone-100'
              }`}
              aria-label={t.nav.allCategoriesBtn}
              title={t.nav.allCategoriesBtn}
            >
              {isCategoryMenuOpen ? <X className="w-5 h-5 shrink-0" /> : <Menu className="w-5 h-5 shrink-0" />}
              <span className="hidden lg:inline text-xs font-bold whitespace-nowrap">
                {t.home.allCategoriesTitle}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsCategoryMenuOpen(false);
                navigateTo({ type: 'home', section: 'market' });
              }}
              className="flex items-center gap-2 text-left group focus:outline-none cursor-pointer whitespace-nowrap shrink-0"
              aria-label={t.nav.homeAria}
            >
              <img
                src={MINISTORE_LOGO_URL}
                alt="Logo MINISTORE Togo"
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-lg bg-[#FDF4DE] border border-stone-200/80 group-hover:scale-105 transition-transform shrink-0"
              />
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F5132]">
                MINISTORE
              </span>
            </button>

            {isMerchant && activeMerchantStore && (
              <div className="hidden xl:flex items-center pl-2.5 border-l border-stone-200">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowStoreSwitcher((prev) => !prev)}
                    className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <StoreIcon className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span className="max-w-[110px] truncate">{activeMerchantStore.name}</span>
                    <ChevronDown className="w-3 h-3 text-stone-400" />
                  </button>

                  {showStoreSwitcher && (
                    <div className="absolute left-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-50 text-xs">
                      <div className="px-3 py-1 text-stone-400 font-semibold uppercase tracking-wider text-[10px]">
                        {t.nav.myStores}
                      </div>
                      {stores
                        .filter((s) => s.ownerId === firebaseUser?.uid || isAdmin)
                        .map((s) => {
                          const eff = resolveEffectiveSubscription(
                            s.subscription,
                            Date.now() + serverNowOffsetMs,
                            s.createdAt
                          );
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setActiveMerchantStoreId(s.id);
                                setShowStoreSwitcher(false);
                                navigateTo({ type: 'merchant_dashboard' });
                              }}
                              className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-stone-50 cursor-pointer ${
                                s.id === activeMerchantStore.id
                                  ? 'bg-emerald-50 text-[#0F5132] font-semibold'
                                  : ''
                              }`}
                            >
                              <div>
                                <p className="font-medium text-stone-900">{s.name}</p>
                                <p className="text-[10px] text-stone-500">
                                  /boutique/{s.slug} · {eff.plan}
                                </p>
                              </div>
                              {s.id === activeMerchantStore.id && (
                                <span className="text-[#0F5132]">✓</span>
                              )}
                            </button>
                          );
                        })}
                      <div className="border-t border-stone-100 my-1" />
                      <button
                        type="button"
                        onClick={() => {
                          setShowStoreSwitcher(false);
                          navigateTo({ type: 'merchant_dashboard', tab: 'settings' });
                        }}
                        className="w-full text-left px-3 py-1.5 text-[#0F5132] hover:bg-emerald-50 font-semibold cursor-pointer"
                      >
                        {t.nav.createNewStore}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Center: Desktop Alibaba Pill Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center flex-1 max-w-2xl bg-white border-2 border-[#0F5132] rounded-full overflow-hidden h-10"
          >
            <select
              value={marketSearchMode}
              onChange={(e) => setMarketSearchMode(e.target.value as 'products' | 'stores')}
              aria-label={t.home.searchAria}
              className="h-full pl-3.5 pr-2 text-xs font-semibold text-stone-800 bg-stone-50 border-r border-stone-200 focus:outline-none cursor-pointer shrink-0"
            >
              <option value="products">{t.nav.searchModeProducts}</option>
              <option value="stores">{t.nav.searchModeStores}</option>
            </select>

            <div className="relative flex-1 min-w-0 h-full">
              <input
                type="text"
                value={marketSearchQuery}
                onChange={(e) => setMarketSearchQuery(e.target.value)}
                placeholder={t.home.marketSearchPlaceholder}
                aria-label={t.home.searchAria}
                className="w-full h-full pl-3.5 pr-8 text-xs sm:text-[13px] text-stone-900 placeholder:text-stone-400 bg-transparent focus:outline-none"
              />
              {marketSearchQuery && (
                <button
                  type="button"
                  onClick={() => setMarketSearchQuery('')}
                  aria-label={t.home.clearSearchAria}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="h-full px-5 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span>{t.common.search}</span>
            </button>
          </form>

          {/* Right: Utility Icons (City, Lang, Favorites, Cart, Account) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Compact City Selector (Desktop) */}
            {availableCities.length > 0 && (
              <div className="hidden lg:flex items-center gap-1 px-2 py-1 text-xs text-stone-700 border border-stone-200 rounded-lg bg-stone-50/70">
                <MapPin className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
                <select
                  value={marketCity}
                  onChange={(e) => {
                    setMarketCity(e.target.value);
                    navigateTo({ type: 'home', section: 'market' });
                  }}
                  aria-label={t.home.cityFilterAria}
                  className="bg-transparent text-xs font-semibold text-stone-800 focus:outline-none cursor-pointer max-w-[90px]"
                >
                  <option value="all">{t.nav.deliverToLabel}</option>
                  {availableCities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <LanguageSwitcher variant="header" className="hidden sm:inline-flex" />

            {/* Favorites */}
            <button
              type="button"
              onClick={() => setIsWishlistOpen(true)}
              className="relative min-w-[38px] sm:min-w-[40px] min-h-[38px] sm:min-h-[40px] flex items-center justify-center text-stone-700 hover:text-rose-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
              aria-label={t.nav.favoritesAria}
              title={t.nav.favoritesTitle}
            >
              <Heart className={`w-5 h-5 ${wishlist.length > 0 ? 'text-rose-600 fill-rose-600/15' : ''}`} />
              {wishlist.length > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-rose-600 text-white text-[10px] font-bold min-w-[16px] h-[16px] px-1 rounded-full flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* Cart */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative min-w-[38px] sm:min-w-[40px] min-h-[38px] sm:min-h-[40px] flex items-center justify-center text-stone-700 hover:text-[#0F5132] hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
              aria-label={t.nav.cartAria}
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-[#DC2626] text-white text-[10px] font-bold min-w-[16px] h-[16px] px-1 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Account / Login (Dedicated button, NOT hidden in ☰) */}
            {!firebaseUser ? (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 text-xs font-semibold text-stone-800 hover:text-[#0F5132] hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                aria-label={t.nav.login}
              >
                <User className="w-4 h-4 text-stone-600 shrink-0" />
                <span className="hidden sm:inline whitespace-nowrap">{t.nav.login}</span>
              </button>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAccountMenu((prev) => !prev)}
                  className="flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 text-xs font-semibold text-stone-800 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
                  title={t.nav.accountMenuTitle}
                >
                  <User className="w-4 h-4 text-[#0F5132] shrink-0" />
                  <span className="hidden sm:inline max-w-[92px] truncate">
                    {currentUser?.displayName || firebaseUser.displayName || t.nav.account}
                  </span>
                  <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-stone-500" />
                </button>

                {showAccountMenu && (
                  <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-50 text-xs">
                    <div className="px-3 py-2 border-b border-stone-100">
                      <p className="font-bold text-stone-900 truncate">
                        {currentUser?.displayName || firebaseUser.email}
                      </p>
                      <p className="text-[11px] text-stone-500 truncate">{firebaseUser.email}</p>
                    </div>

                    <div className="sm:hidden px-3 py-2 border-b border-stone-100">
                      <LanguageSwitcher variant="menu" />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        navigateTo({ type: 'account' });
                      }}
                      className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-stone-50 text-stone-700 cursor-pointer"
                    >
                      <User className="w-4 h-4 text-[#0F5132]" />
                      <span>{t.nav.accountAndOrders}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        navigateTo({ type: 'order_tracking', orderCode: '' });
                      }}
                      className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-stone-50 text-stone-700 cursor-pointer"
                    >
                      <Package className="w-4 h-4 text-[#0F5132]" />
                      <span>{t.nav.orderTrackingFull}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        setIsWishlistOpen(true);
                      }}
                      className="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-stone-50 text-stone-700 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Heart className="w-4 h-4 text-rose-600" />
                        <span>{t.nav.favorites}</span>
                      </span>
                      {wishlist.length > 0 && (
                        <span className="text-[11px] font-mono text-stone-500 tabular-nums">
                          {wishlist.length}
                        </span>
                      )}
                    </button>

                    <div className="px-2 py-1">
                      <PWAInstallButton variant="menu" />
                    </div>

                    {isMerchant && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          navigateTo({ type: 'merchant_dashboard' });
                        }}
                        className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-emerald-50 text-[#0F5132] font-semibold cursor-pointer"
                      >
                        <StoreIcon className="w-4 h-4" />
                        <span>{t.nav.merchantSpace}</span>
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          navigateTo({ type: 'admin_dashboard' });
                        }}
                        className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-amber-50 text-amber-800 font-semibold cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                        <span>{t.nav.superAdminConsole}</span>
                      </button>
                    )}

                    {import.meta.env.DEV && isAdmin && (
                      <div className="my-1.5 pt-1.5 border-t border-stone-100 px-2">
                        <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                          {t.nav.rolePreview}
                        </p>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleSwitchRole('customer')}
                            className="flex-1 py-1 text-[10px] bg-stone-100 hover:bg-stone-200 rounded font-medium cursor-pointer"
                          >
                            {t.nav.roleBuyer}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchRole('merchant')}
                            className="flex-1 py-1 text-[10px] bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] rounded font-medium cursor-pointer"
                          >
                            {t.nav.roleSeller}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchRole('admin')}
                            className="flex-1 py-1 text-[10px] bg-amber-50 hover:bg-amber-100 text-amber-800 rounded font-medium cursor-pointer"
                          >
                            {t.nav.roleAdmin}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="border-t border-stone-100 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await logout();
                          setShowAccountMenu(false);
                          navigateTo({ type: 'home', section: 'market' });
                        }}
                        className="w-full text-left px-3 py-2 flex items-center gap-2 text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{t.nav.logout}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* MOBILE SEARCH BAR (Compact Row 2 on Phones) */}
        <div className="md:hidden px-3 pb-2.5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center bg-stone-50 border border-stone-300 focus-within:border-[#0F5132] rounded-full overflow-hidden h-9"
          >
            <Search className="w-4 h-4 text-stone-400 ml-3 shrink-0" />
            <input
              type="text"
              value={marketSearchQuery}
              onChange={(e) => setMarketSearchQuery(e.target.value)}
              placeholder={t.home.marketSearchPlaceholder}
              aria-label={t.home.searchAria}
              className="flex-1 min-w-0 h-full px-2 text-xs text-stone-900 placeholder:text-stone-400 bg-transparent focus:outline-none"
            />
            {marketSearchQuery && (
              <button
                type="button"
                onClick={() => setMarketSearchQuery('')}
                aria-label={t.home.clearSearchAria}
                className="px-1.5 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="h-full px-3.5 bg-[#0F5132] text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              {t.common.search}
            </button>
          </form>
        </div>

        {/* ROW 2 — Alibaba-Style Sub-Navigation Bar (Desktop) */}
        <div className="hidden md:block border-t border-stone-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-4 text-xs">
            {/* Left: Quick Discovery Links */}
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  setIsCategoryMenuOpen(false);
                  setMarketVerifiedOnly(false);
                  navigateTo({ type: 'home', section: 'stores' });
                }}
                className={`inline-flex items-center gap-1 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeView.type === 'home' && activeView.section === 'stores' && !marketVerifiedOnly
                    ? 'text-[#0F5132] font-bold'
                    : 'text-stone-700 hover:text-[#0F5132]'
                }`}
              >
                <StoreIcon className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
                <span>{t.nav.stores}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleVerified}
                className={`inline-flex items-center gap-1 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  marketVerifiedOnly && activeView.type === 'home' && activeView.section === 'stores'
                    ? 'text-[#0F5132] font-bold'
                    : 'text-stone-700 hover:text-[#0F5132]'
                }`}
              >
                <BadgeCheck className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
                <span>{t.nav.verifiedStoresLink}</span>
              </button>

              <button
                type="button"
                onClick={handleNewArrivals}
                className="inline-flex items-center gap-1 py-1.5 font-medium text-stone-700 hover:text-[#0F5132] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#EAB308] shrink-0" />
                <span>{t.nav.newArrivalsLink}</span>
              </button>
            </div>

            {/* Right: Dedicated Buttons (Abonnements, Suivi & Aide, Vendre sur MINISTORE) */}
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  setIsCategoryMenuOpen(false);
                  navigateTo({ type: 'home', section: 'pricing' });
                }}
                className={`inline-flex items-center gap-1 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeView.type === 'home' && activeView.section === 'pricing'
                    ? 'text-[#0F5132] font-bold'
                    : 'text-stone-700 hover:text-[#0F5132]'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>{t.nav.pricing}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsCategoryMenuOpen(false);
                  navigateTo({ type: 'order_tracking', orderCode: '' });
                }}
                className={`inline-flex items-center gap-1 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeView.type === 'order_tracking'
                    ? 'text-[#0F5132] font-bold'
                    : 'text-stone-700 hover:text-[#0F5132]'
                }`}
              >
                <Package className="w-3.5 h-3.5 shrink-0" />
                <span>{t.nav.helpAndTrackingLink}</span>
              </button>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'admin_dashboard' })}
                  className="font-bold text-amber-800 hover:text-amber-900 whitespace-nowrap cursor-pointer"
                >
                  {t.nav.adminConsoleBtn}
                </button>
              ) : isMerchant ? (
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'merchant_dashboard' })}
                  className="inline-flex items-center gap-1 font-bold text-[#0F5132] hover:underline whitespace-nowrap cursor-pointer"
                >
                  <StoreIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.nav.sellerSpaceBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsCategoryMenuOpen(false);
                    navigateTo({ type: 'home', section: 'sell' });
                  }}
                  className={`inline-flex items-center gap-1 font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    activeView.type === 'home' && activeView.section === 'sell'
                      ? 'text-[#0F5132] underline underline-offset-4'
                      : 'text-[#0F5132] hover:underline'
                  }`}
                >
                  <StoreIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.nav.sellOnMinistore}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Alibaba-Style Categories Mega-Menu */}
      <CategoryMegaMenu
        isOpen={isCategoryMenuOpen}
        onClose={() => setIsCategoryMenuOpen(false)}
      />
    </>
  );
};
