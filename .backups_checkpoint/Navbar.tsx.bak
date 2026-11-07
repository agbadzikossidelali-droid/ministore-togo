import React, { useState } from 'react';
import {
  Building2,
  ChevronDown,
  Compass,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  User,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { MINISTORE_LOGO_URL } from '../lib/togoData';
import { UserRole } from '../types';

export const Navbar: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    isMerchant,
    loginAs,
    logout,
    isFirebaseConnected,
    firebaseUser,
    loginWithGoogle,
    openAuthModal
  } = useAuth();
  const { activeView, navigateTo, cartCount, setIsCartOpen, stores, activeMerchantStore, setActiveMerchantStoreId } = useStore();
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showStoreSwitcher, setShowStoreSwitcher] = useState(false);

  // Switch role helper
  const handleSwitchRole = (role: UserRole) => {
    loginAs(role);
    setShowRoleMenu(false);
    if (role === 'admin') {
      navigateTo({ type: 'admin_dashboard' });
    } else if (role === 'merchant') {
      navigateTo({ type: 'merchant_dashboard' });
    } else {
      navigateTo({ type: 'home' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      {/* Top Banner Context Togo */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`inline-block w-2 h-2 rounded-full ${isFirebaseConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
            <span className="font-medium text-white">MINISTORE Togo</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="hidden sm:inline text-emerald-400 font-mono text-[11px]">
              {isFirebaseConnected ? 'Cloud Firestore & Auth Connectés' : 'Mode local'}
            </span>
            <span className="hidden md:inline text-slate-400 font-mono">· 0% de commission</span>
          </div>

          {/* Quick Role Switcher & Firebase Auth */}
          <div className="relative flex items-center gap-2">
            {!firebaseUser ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => openAuthModal('login')}
                  className="flex items-center gap-1.5 text-xs font-semibold bg-white text-slate-800 hover:bg-slate-100 px-2.5 py-0.5 rounded shadow-xs transition-colors"
                  title="Continuer avec Google"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                  <span className="hidden sm:inline">Google</span>
                </button>
                <button
                  onClick={() => openAuthModal('login')}
                  className="flex items-center gap-1.5 text-xs font-semibold bg-[#1877F2] text-white hover:bg-[#166fe5] px-2.5 py-0.5 rounded shadow-xs transition-colors"
                  title="Continuer avec Facebook"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                  <span className="hidden sm:inline">Facebook</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span className="truncate max-w-[140px] font-medium">{firebaseUser.displayName || firebaseUser.email}</span>
              </div>
            )}

            <button
              onClick={() => setShowRoleMenu(!showRoleMenu)}
              className="flex items-center gap-1.5 text-xs text-slate-200 bg-slate-800 hover:bg-slate-700 px-2.5 py-0.5 rounded transition-colors"
              title="Changer de rôle ou gérer le compte"
            >
              <UserCheck className="w-3.5 h-3.5 text-blue-400" />
              <span className="font-medium truncate max-w-[140px]">
                {currentUser?.role === 'admin' ? 'Super-Admin' : currentUser?.role === 'merchant' ? 'Commerçant' : 'Acheteur'}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showRoleMenu && (
              <div className="absolute right-0 mt-1 w-64 bg-white text-slate-900 rounded-lg shadow-xl border border-slate-200 py-1.5 z-50 text-xs">
                {/* Real Firebase Google & Facebook Sign-In */}
                <div className="p-2 border-b border-slate-100 bg-slate-50 rounded-t-lg">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Authentification Firebase
                  </div>
                  {firebaseUser ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        {firebaseUser.photoURL ? (
                          <img src={firebaseUser.photoURL} alt="Avatar" className="w-6 h-6 rounded-full" />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-[10px]">
                            {firebaseUser.email?.[0].toUpperCase() || 'U'}
                          </div>
                        )}
                        <div className="truncate">
                          <p className="font-semibold text-slate-900 truncate">{firebaseUser.displayName || firebaseUser.email}</p>
                          <p className="text-[10px] text-emerald-600 font-mono">
                            Connecté ({firebaseUser.providerData?.[0]?.providerId === 'facebook.com' ? 'Facebook' : 'Google'})
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await logout();
                          setShowRoleMenu(false);
                        }}
                        className="w-full py-1 px-2 text-rose-600 hover:bg-rose-50 rounded text-center font-semibold text-[11px] transition-colors"
                      >
                        Se déconnecter
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <button
                        onClick={() => {
                          setShowRoleMenu(false);
                          openAuthModal('login');
                        }}
                        className="w-full py-1.5 px-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-md font-semibold text-slate-700 flex items-center justify-center gap-2 shadow-xs transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                        </svg>
                        <span>Continuer avec Google</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowRoleMenu(false);
                          openAuthModal('login');
                        }}
                        className="w-full py-1.5 px-2 bg-[#1877F2] hover:bg-[#166fe5] text-white rounded-md font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
                      >
                        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                        </svg>
                        <span>Continuer avec Facebook</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* User Workspace Links based on authentic role */}
                <div className="px-3 pt-2 pb-1 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  Mon Espace MINISTORE
                </div>

                {isAdmin && (
                  <button
                    onClick={() => {
                      setShowRoleMenu(false);
                      navigateTo({ type: 'admin_dashboard' });
                    }}
                    className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-amber-50 text-amber-800 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    <div>
                      <p className="font-semibold text-xs">Console Super-Admin</p>
                      <p className="text-[10px] text-slate-500">Valider Flooz/Mixx & Pilotes</p>
                    </div>
                  </button>
                )}

                {isMerchant && (
                  <button
                    onClick={() => {
                      setShowRoleMenu(false);
                      navigateTo({ type: 'merchant_dashboard' });
                    }}
                    className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-blue-50 text-blue-700 transition-colors"
                  >
                    <StoreIcon className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="font-semibold text-xs">Espace Commerçant</p>
                      <p className="text-[10px] text-slate-500">Gérer mes boutiques & stocks</p>
                    </div>
                  </button>
                )}

                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    navigateTo({ type: 'home' });
                  }}
                  className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-slate-50 text-slate-700 transition-colors"
                >
                  <User className="w-4 h-4 text-emerald-600" />
                  <div>
                    <p className="font-semibold text-xs">Boutiques & Achats</p>
                    <p className="text-[10px] text-slate-500">Catalogue public Togo</p>
                  </div>
                </button>

                {/* Simulation réservée exclusivement au Super-Admin en environnement de dev */}
                {import.meta.env.DEV && isAdmin && (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <div className="px-3 pb-1 text-slate-400 font-medium text-[9px] uppercase tracking-wider">
                      Outils de test Admin (Dev)
                    </div>
                    <div className="flex gap-1 px-2 pb-1">
                      <button
                        onClick={() => {
                          loginAs('customer');
                          setShowRoleMenu(false);
                          navigateTo({ type: 'home' });
                        }}
                        className="flex-1 py-1 px-1.5 text-[10px] bg-slate-100 hover:bg-slate-200 rounded text-slate-700 text-center font-medium"
                      >
                        Acheteur
                      </button>
                      <button
                        onClick={() => {
                          loginAs('merchant');
                          setShowRoleMenu(false);
                          navigateTo({ type: 'merchant_dashboard' });
                        }}
                        className="flex-1 py-1 px-1.5 text-[10px] bg-blue-50 hover:bg-blue-100 rounded text-blue-700 text-center font-medium"
                      >
                        Vendeur
                      </button>
                      <button
                        onClick={() => {
                          loginAs('admin');
                          setShowRoleMenu(false);
                          navigateTo({ type: 'admin_dashboard' });
                        }}
                        className="flex-1 py-1 px-1.5 text-[10px] bg-amber-50 hover:bg-amber-100 rounded text-amber-800 text-center font-medium"
                      >
                        Admin
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Top Bar Contract: Brand - Nav Links - Primary Action */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single element brand wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => navigateTo({ type: 'home' })}
            className="flex items-center gap-2.5 sm:gap-3 text-left group focus:outline-none"
            aria-label="Accueil MINISTORE Togo"
          >
            <img
              src={MINISTORE_LOGO_URL}
              alt="Logo MINISTORE Togo"
              className="w-10 h-10 sm:w-11 sm:h-11 object-contain rounded-xl shadow-xs group-hover:scale-105 transition-transform shrink-0"
            />
            <div>
              <div className="text-lg font-extrabold tracking-tight text-slate-900 group-hover:text-blue-700 transition-colors leading-tight">
                MINISTORE
              </div>
              <p className="text-[10px] font-bold text-blue-600 tracking-wider uppercase">
                Togo
              </p>
            </div>
          </button>

          {/* Active Store Indicator for Merchants */}
          {isMerchant && activeMerchantStore && (
            <div className="hidden lg:flex items-center pl-3 border-l border-slate-200">
              <div className="relative">
                <button
                  onClick={() => setShowStoreSwitcher(!showStoreSwitcher)}
                  className="flex items-center gap-2 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                >
                  <StoreIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span className="max-w-[130px] truncate">{activeMerchantStore.name}</span>
                  <span className="text-[10px] text-slate-500 font-mono">({activeMerchantStore.subscription.plan})</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {showStoreSwitcher && (
                  <div className="absolute left-0 mt-1 w-64 bg-white rounded-lg shadow-xl border border-slate-200 py-1.5 z-50 text-xs">
                    <div className="px-3 py-1 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      Mes Boutiques
                    </div>
                    {stores
                      .filter((s) => s.ownerId === currentUser?.uid || isAdmin)
                      .map((s) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            setActiveMerchantStoreId(s.id);
                            setShowStoreSwitcher(false);
                            navigateTo({ type: 'merchant_dashboard' });
                          }}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 ${s.id === activeMerchantStore.id ? 'bg-blue-50 text-blue-700 font-semibold' : ''}`}
                        >
                          <div>
                            <p className="font-medium text-slate-900">{s.name}</p>
                            <p className="text-[10px] text-slate-500">/boutique/{s.slug} · Plan {s.subscription.plan}</p>
                          </div>
                          {s.id === activeMerchantStore.id && <span className="text-blue-600">✓</span>}
                        </button>
                      ))}
                    <div className="border-t border-slate-100 my-1"></div>
                    <button
                      onClick={() => {
                        setShowStoreSwitcher(false);
                        navigateTo({ type: 'merchant_dashboard', tab: 'settings' });
                      }}
                      className="w-full text-left px-3 py-1.5 text-blue-600 hover:bg-blue-50 font-medium"
                    >
                      + Créer une nouvelle boutique
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            onClick={() => navigateTo({ type: 'home' })}
            className={`hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 ${activeView.type === 'home' ? 'text-blue-600 font-semibold' : ''}`}
          >
            Explorer
          </button>

          <button
            onClick={() => {
              // Open first active store preview
              const firstStore = stores[0];
              if (firstStore) navigateTo({ type: 'store_public', slug: firstStore.slug });
            }}
            className={`hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${activeView.type === 'store_public' ? 'text-blue-600 font-semibold' : ''}`}
          >
            <Compass className="w-4 h-4" />
            <span>Boutiques du Togo</span>
          </button>

          <button
            onClick={() => navigateTo({ type: 'order_tracking', orderCode: 'MN-7842' })}
            className={`hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${activeView.type === 'order_tracking' ? 'text-blue-600 font-semibold' : ''}`}
          >
            <Package className="w-4 h-4" />
            <span>Suivi de Commande</span>
          </button>

          {isAdmin && (
            <button
              onClick={() => navigateTo({ type: 'admin_dashboard' })}
              className={`hover:text-amber-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${activeView.type === 'admin_dashboard' ? 'text-amber-700 font-bold' : 'text-amber-800'}`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>Super-Admin</span>
            </button>
          )}
        </nav>

        {/* Zone 3: Primary Action & Cart */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Cart Trigger */}
          <button
            onClick={() => setIsCartOpen(true)}
            className="relative p-2.5 text-slate-700 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-colors"
            aria-label="Voir le panier"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
                {cartCount}
              </span>
            )}
          </button>

          {/* Connect button if not logged in */}
          {!firebaseUser && (
            <button
              onClick={() => openAuthModal('login')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <User className="w-4 h-4 text-slate-500" />
              <span>Se connecter</span>
            </button>
          )}

          {/* Primary Action Button */}
          {currentUser?.role === 'admin' ? (
            <button
              onClick={() => navigateTo({ type: 'admin_dashboard' })}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-sm transition-colors whitespace-nowrap"
            >
              Console Admin
            </button>
          ) : isMerchant ? (
            <button
              onClick={() => navigateTo({ type: 'merchant_dashboard' })}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors whitespace-nowrap flex items-center gap-1.5"
            >
              <StoreIcon className="w-3.5 h-3.5" />
              <span>Espace Vendeur</span>
            </button>
          ) : (
            <button
              onClick={() => openAuthModal('register', 'merchant')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors whitespace-nowrap"
            >
              Ouvrir ma Boutique
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
