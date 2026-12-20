import React, { useState } from 'react';
import {
  ChevronDown,
  Compass,
  Heart,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  User,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { resolveEffectiveSubscription } from '../lib/subscriptionUtils';
import { MINISTORE_LOGO_URL } from '../lib/togoData';
import { UserRole } from '../types';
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
    serverNowOffsetMs
  } = useStore();
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showStoreSwitcher, setShowStoreSwitcher] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSwitchRole = (role: UserRole) => {
    loginAs(role);
    setShowAccountMenu(false);
    if (role === 'admin') {
      navigateTo({ type: 'admin_dashboard' });
    } else if (role === 'merchant') {
      navigateTo({ type: 'merchant_dashboard' });
    } else {
      navigateTo({ type: 'home' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FCFBF7]/95 backdrop-blur-md border-b border-stone-200/90">
      <div className="h-1 w-full togo-woven-accent" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand Mark & Merchant Store Switcher */}
        <div className="flex items-center gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home' })}
            className="flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer"
            aria-label="Accueil MINISTORE Togo"
          >
            <img
              src={MINISTORE_LOGO_URL}
              alt="Logo MINISTORE Togo"
              className="w-10 h-10 object-contain rounded-xl bg-[#FDF4DE] border border-stone-200/80 shadow-xs group-hover:scale-105 transition-transform shrink-0"
            />
            <div>
              <div className="text-base sm:text-lg font-extrabold tracking-tight text-stone-900 group-hover:text-[#0F5132] transition-colors leading-tight">
                MINISTORE
              </div>
              <p className="text-[10px] font-bold text-[#0F5132] tracking-widest uppercase">
                Togo
              </p>
            </div>
          </button>

          {isMerchant && activeMerchantStore && (
            <div className="hidden xl:flex items-center pl-3 border-l border-stone-200">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowStoreSwitcher((prev) => !prev)}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors cursor-pointer"
                >
                  <StoreIcon className="w-3.5 h-3.5 text-[#0F5132]" />
                  <span className="max-w-[130px] truncate">{activeMerchantStore.name}</span>
                  <span className="text-[10px] text-stone-500 font-mono">
                    ({resolveEffectiveSubscription(activeMerchantStore.subscription, Date.now() + serverNowOffsetMs, activeMerchantStore.createdAt).plan})
                  </span>
                  <ChevronDown className="w-3 h-3 text-stone-400" />
                </button>

                {showStoreSwitcher && (
                  <div className="absolute left-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-50 text-xs">
                    <div className="px-3 py-1 text-stone-400 font-semibold uppercase tracking-wider text-[10px]">
                      Mes Boutiques
                    </div>
                    {stores
                      .filter((s) => s.ownerId === firebaseUser?.uid || isAdmin)
                      .map((s) => {
                        const eff = resolveEffectiveSubscription(s.subscription, Date.now() + serverNowOffsetMs, s.createdAt);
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
                              s.id === activeMerchantStore.id ? 'bg-emerald-50 text-[#0F5132] font-semibold' : ''
                            }`}
                          >
                            <div>
                              <p className="font-medium text-stone-900">{s.name}</p>
                              <p className="text-[10px] text-stone-500">/boutique/{s.slug} · {eff.plan}</p>
                            </div>
                            {s.id === activeMerchantStore.id && <span className="text-[#0F5132]">✓</span>}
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
                      + Créer une nouvelle boutique
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Zone 2: Primary Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-stone-600">
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home' })}
            className={`hover:text-[#0F5132] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView.type === 'home' ? 'text-[#0F5132] font-bold' : ''
            }`}
          >
            Explorer
          </button>

          <button
            type="button"
            onClick={() => {
              const firstStore = stores.find((s) => s.isActive) || stores[0];
              if (firstStore) navigateTo({ type: 'store_public', slug: firstStore.slug });
            }}
            className={`hover:text-[#0F5132] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              activeView.type === 'store_public' ? 'text-[#0F5132] font-bold' : ''
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Boutiques</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo({ type: 'order_tracking', orderCode: '' })}
            className={`hover:text-[#0F5132] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              activeView.type === 'order_tracking' ? 'text-[#0F5132] font-bold' : ''
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Suivi</span>
          </button>

          {firebaseUser && (
            <button
              type="button"
              onClick={() => navigateTo({ type: 'account' })}
              className={`hover:text-[#0F5132] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeView.type === 'account' ? 'text-[#0F5132] font-bold' : ''
              }`}
            >
              <User className="w-4 h-4" />
              <span>Mon compte</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigateTo({ type: 'admin_dashboard' })}
              className={`hover:text-amber-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeView.type === 'admin_dashboard' ? 'text-amber-700 font-bold' : 'text-amber-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>Admin</span>
            </button>
          )}
        </nav>

        {/* Zone 3: PWA Install, Cart, Account & Primary CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <PWAInstallButton variant="compact" className="hidden sm:inline-flex" />

          {/* Favorites Button */}
          <button
            type="button"
            onClick={() => setIsWishlistOpen(true)}
            className="relative min-w-[40px] sm:min-w-[44px] min-h-[40px] sm:min-h-[44px] flex items-center justify-center text-stone-700 hover:text-rose-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Voir mes favoris"
            title="Mes favoris"
          >
            <Heart className={`w-5 h-5 ${wishlist.length > 0 ? 'text-rose-600 fill-rose-600/15' : ''}`} />
            {wishlist.length > 0 && (
              <span className="absolute top-1 right-1 bg-rose-600 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-xs">
                {wishlist.length}
              </span>
            )}
          </button>

          {/* Cart Button */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-700 hover:text-[#0F5132] hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Voir le panier"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute top-1 right-1 bg-[#DC2626] text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-xs">
                {cartCount}
              </span>
            )}
          </button>

          {/* Auth / Account Menu */}
          {!firebaseUser ? (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-stone-700 hover:text-[#0F5132] hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            >
              <User className="w-4 h-4 text-stone-500" />
              <span>Connexion</span>
            </button>
          ) : (
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setShowAccountMenu((prev) => !prev)}
                className="flex items-center gap-1.5 min-h-[40px] px-2.5 py-1.5 text-xs font-semibold text-stone-800 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
                title="Menu du compte"
              >
                <span className="w-2 h-2 rounded-full bg-[#0F5132]" />
                <span className="max-w-[110px] truncate">
                  {currentUser?.displayName || firebaseUser.displayName || 'Mon compte'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-stone-100">
                    <p className="font-bold text-stone-900 truncate">
                      {currentUser?.displayName || firebaseUser.email}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate">{firebaseUser.email}</p>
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
                    <span>Mon compte & Commandes</span>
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
                      <span>Mes favoris</span>
                    </span>
                    {wishlist.length > 0 && (
                      <span className="text-[11px] font-mono text-stone-500 tabular-nums">
                        {wishlist.length}
                      </span>
                    )}
                  </button>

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
                      <span>Espace Commerçant</span>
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
                      <span>Console Super-Admin</span>
                    </button>
                  )}

                  {import.meta.env.DEV && isAdmin && (
                    <div className="my-1.5 pt-1.5 border-t border-stone-100 px-2">
                      <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                        Prévisualisation rôle (Dev)
                      </p>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleSwitchRole('customer')}
                          className="flex-1 py-1 text-[10px] bg-stone-100 hover:bg-stone-200 rounded font-medium cursor-pointer"
                        >
                          Acheteur
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwitchRole('merchant')}
                          className="flex-1 py-1 text-[10px] bg-emerald-50 hover:bg-emerald-100 text-[#0F5132] rounded font-medium cursor-pointer"
                        >
                          Vendeur
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwitchRole('admin')}
                          className="flex-1 py-1 text-[10px] bg-amber-50 hover:bg-amber-100 text-amber-800 rounded font-medium cursor-pointer"
                        >
                          Admin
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
                        navigateTo({ type: 'home' });
                      }}
                      className="w-full text-left px-3 py-2 flex items-center gap-2 text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Se déconnecter</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Primary Role CTA */}
          {isAdmin ? (
            <button
              type="button"
              onClick={() => navigateTo({ type: 'admin_dashboard' })}
              className="min-h-[40px] px-3 sm:px-4 py-2 text-xs font-bold text-stone-950 bg-[#EAB308] hover:bg-yellow-400 rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              Console Admin
            </button>
          ) : isMerchant ? (
            <button
              type="button"
              onClick={() => navigateTo({ type: 'merchant_dashboard' })}
              className="min-h-[40px] px-3 sm:px-4 py-2 text-xs font-bold text-white bg-[#0F5132] hover:bg-[#0A3822] rounded-xl shadow-xs transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer"
            >
              <StoreIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Espace Vendeur</span>
              <span className="sm:hidden">Vendre</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('register', 'merchant')}
              className="min-h-[40px] px-3 sm:px-4 py-2 text-xs font-bold text-white bg-[#0F5132] hover:bg-[#0A3822] rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="hidden sm:inline">Ouvrir ma Boutique</span>
              <span className="sm:hidden">Vendre</span>
            </button>
          )}

          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-700 hover:text-[#0F5132] hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1.5 shadow-lg">
          <PWAInstallButton variant="menu" />

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              navigateTo({ type: 'home' });
            }}
            className={`w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 ${
              activeView.type === 'home' ? 'bg-emerald-50 text-[#0F5132]' : 'text-stone-700 hover:bg-stone-50'
            }`}
          >
            <StoreIcon className="w-4 h-4 text-[#0F5132]" />
            <span>Explorer MINISTORE</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              const firstActive = stores.find((s) => s.isActive) || stores[0];
              if (firstActive) navigateTo({ type: 'store_public', slug: firstActive.slug });
            }}
            className={`w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 ${
              activeView.type === 'store_public' ? 'bg-emerald-50 text-[#0F5132]' : 'text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Compass className="w-4 h-4 text-[#0F5132]" />
            <span>Boutiques du Togo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setIsWishlistOpen(true);
            }}
            className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between text-stone-700 hover:bg-stone-50"
          >
            <span className="flex items-center gap-2.5">
              <Heart className="w-4 h-4 text-rose-600" />
              <span>Mes favoris</span>
            </span>
            {wishlist.length > 0 && (
              <span className="text-[11px] font-mono text-stone-500 tabular-nums">
                {wishlist.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              navigateTo({ type: 'order_tracking', orderCode: '' });
            }}
            className={`w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 ${
              activeView.type === 'order_tracking' ? 'bg-emerald-50 text-[#0F5132]' : 'text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Package className="w-4 h-4 text-[#0F5132]" />
            <span>Suivi de Commande</span>
          </button>

          {firebaseUser && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateTo({ type: 'account' });
              }}
              className={`w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 ${
                activeView.type === 'account' ? 'bg-emerald-50 text-[#0F5132]' : 'text-stone-700 hover:bg-stone-50'
              }`}
            >
              <User className="w-4 h-4 text-[#0F5132]" />
              <span>Mon compte & Commandes</span>
            </button>
          )}

          {isMerchant && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateTo({ type: 'merchant_dashboard' });
              }}
              className={`w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 ${
                activeView.type === 'merchant_dashboard' ? 'bg-emerald-50 text-[#0F5132]' : 'text-[#0F5132] hover:bg-emerald-50'
              }`}
            >
              <StoreIcon className="w-4 h-4" />
              <span>Espace Commerçant</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateTo({ type: 'admin_dashboard' });
              }}
              className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold text-amber-900 bg-amber-50 flex items-center gap-2.5"
            >
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>Console Super-Admin</span>
            </button>
          )}

          {!firebaseUser ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openAuthModal('login');
              }}
              className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold text-stone-800 border border-stone-200 hover:bg-stone-50 flex items-center gap-2.5"
            >
              <User className="w-4 h-4 text-stone-600" />
              <span>Se connecter / Créer un compte</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await logout();
                setMobileMenuOpen(false);
                navigateTo({ type: 'home' });
              }}
              className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
            >
              <LogOut className="w-4 h-4" />
              <span>Se déconnecter</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
};
