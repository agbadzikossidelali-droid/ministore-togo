import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Heart,
  LogOut,
  Package,
  Phone,
  Save,
  Search,
  ShieldCheck,
  Store as StoreIcon,
  Trash2,
  User as UserIcon
} from 'lucide-react';
import { AccountViewSkeleton } from '../components/PageSkeleton';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  DEFAULT_PRODUCT_IMAGE_URL,
  formatXOF,
  MINISTORE_LOGO_URL,
  validateTogolesePhone
} from '../lib/togoData';
import { OrderStatus, WishlistItemSnapshot } from '../types';

const STATUS_BADGE: Record<OrderStatus, { label: string; classes: string }> = {
  pending: { label: 'En attente', classes: 'bg-amber-50 text-amber-800 border-amber-200' },
  confirmed: { label: 'Confirmée', classes: 'bg-emerald-50 text-[#0F5132] border-emerald-200' },
  preparing: { label: 'Préparation', classes: 'bg-sky-50 text-sky-800 border-sky-200' },
  ready: { label: 'Prête', classes: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  delivered: { label: 'Livrée', classes: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  picked_up: { label: 'Récupérée', classes: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  cancelled: { label: 'Annulée', classes: 'bg-rose-50 text-rose-800 border-rose-200' },
  rejected: { label: 'Refusée', classes: 'bg-rose-50 text-rose-800 border-rose-200' }
};

export const AccountView: React.FC = () => {
  const {
    currentUser,
    firebaseUser,
    isAdmin,
    isMerchant,
    authLoading,
    authProfileError,
    retryProfileSync,
    openAuthModal,
    updateUserProfile,
    logout
  } = useAuth();
  const {
    orders,
    stores,
    products,
    wishlist,
    wishlistItems,
    toggleWishlist,
    navigateTo,
    showToast
  } = useStore();

  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState(currentUser?.phoneNumber || '');
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [trackingQuery, setTrackingQuery] = useState('');

  useEffect(() => {
    setDisplayName(currentUser?.displayName || '');
    setPhoneNumber(currentUser?.phoneNumber || '');
  }, [currentUser?.displayName, currentUser?.phoneNumber]);

  const handleTrackingLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackingQuery.trim().toUpperCase();
    if (!cleaned) return;
    navigateTo({ type: 'order_tracking', orderCode: cleaned });
  };

  const resolvedFavorites: WishlistItemSnapshot[] = wishlist
    .map((productId): WishlistItemSnapshot | null => {
      const liveProduct = products.find((p) => p.id === productId);
      const cached = wishlistItems.find((item) => item.productId === productId);
      const storeId = liveProduct?.storeId || cached?.storeId || '';
      const store = storeId ? stores.find((s) => s.id === storeId) : undefined;
      const resolvedSlug = store?.slug || cached?.storeSlug;
      if (liveProduct) {
        const mainImg = liveProduct.images?.find((i) => i.isMain) || liveProduct.images?.[0];
        return {
          productId: liveProduct.id,
          storeId: liveProduct.storeId,
          ...(resolvedSlug ? { storeSlug: resolvedSlug } : {}),
          storeName: store?.name || cached?.storeName || 'Boutique MINISTORE',
          title: liveProduct.title,
          category: liveProduct.category,
          priceXOF: liveProduct.priceXOF,
          imageUrl: mainImg?.url || cached?.imageUrl || '',
          savedAt: cached?.savedAt || liveProduct.createdAt
        };
      }
      if (cached) {
        return {
          ...cached,
          ...(resolvedSlug ? { storeSlug: resolvedSlug } : {}),
          storeName: store?.name || cached.storeName || 'Boutique MINISTORE'
        };
      }
      return null;
    })
    .filter((item): item is WishlistItemSnapshot => item !== null);

  const renderFavoritesCard = () => (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
      <div className="p-5 border-b border-stone-100 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-600 fill-rose-600/15" />
            <span>Mes favoris ({wishlist.length})</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Articles sauvegardés pour les retrouver facilement
          </p>
        </div>
      </div>

      {resolvedFavorites.length === 0 ? (
        <div className="p-8 text-center space-y-2.5">
          <Heart className="w-8 h-8 text-stone-300 mx-auto" />
          <p className="text-xs font-semibold text-stone-700">Aucun favori enregistré</p>
          <p className="text-xs text-stone-500 max-w-xs mx-auto">
            Cliquez sur le cœur d’un article dans une boutique pour le garder ici.
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {resolvedFavorites.map((item) => (
            <div
              key={item.productId}
              className="rounded-xl border border-stone-200/80 p-3 flex items-center gap-3 hover:border-[#0F5132]/40 transition-colors"
            >
              <button
                type="button"
                onClick={() =>
                  item.storeSlug
                    ? navigateTo({ type: 'store_public', slug: item.storeSlug, productId: item.productId })
                    : navigateTo({ type: 'home' })
                }
                className="w-16 h-16 rounded-lg bg-[#F7F2E8] overflow-hidden shrink-0 cursor-pointer"
              >
                <img
                  src={item.imageUrl || DEFAULT_PRODUCT_IMAGE_URL}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (!e.currentTarget.src.endsWith(DEFAULT_PRODUCT_IMAGE_URL)) {
                      e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-stone-500 truncate">
                  {item.storeName || 'Boutique MINISTORE'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    item.storeSlug
                      ? navigateTo({ type: 'store_public', slug: item.storeSlug, productId: item.productId })
                      : navigateTo({ type: 'home' })
                  }
                  className="text-left text-xs font-semibold text-stone-900 hover:text-[#0F5132] line-clamp-1 cursor-pointer"
                >
                  {item.title}
                </button>
                <p className="text-xs font-bold font-mono text-[#0F5132] tabular-nums mt-0.5">
                  {formatXOF(item.priceXOF)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleWishlist(item.productId)}
                aria-label={`Retirer ${item.title} des favoris`}
                className="min-w-[34px] min-h-[34px] rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (authLoading) {
    return <AccountViewSkeleton />;
  }

  if (firebaseUser && !currentUser) {
    return (
      <div className="max-w-xl mx-auto py-14 px-4 sm:px-6">
        <div className="bg-white rounded-3xl p-7 sm:p-10 border border-amber-200 shadow-xs text-center space-y-4">
          <h1 className="text-xl font-bold text-stone-900">Synchronisation du profil en attente</h1>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {authProfileError ||
              'Votre session est active mais le profil Firestore n’a pas encore été synchronisé.'}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                void retryProfileSync();
              }}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Réessayer la synchronisation
            </button>
            <button
              type="button"
              onClick={() => {
                void logout();
              }}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Se déconnecter
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !currentUser) {
    return (
      <div className="max-w-2xl mx-auto py-14 px-4 sm:px-6 space-y-6">
        <div className="bg-white rounded-3xl p-7 sm:p-10 border border-stone-200 shadow-xs text-center space-y-4">
          <img
            src={MINISTORE_LOGO_URL}
            alt="MINISTORE Togo"
            className="w-16 h-16 rounded-2xl object-contain bg-[#FDF4DE] p-1.5 mx-auto border border-stone-200"
          />
          <h1 className="text-2xl font-bold text-stone-900">Mon Compte MINISTORE Togo</h1>
          <p className="text-xs sm:text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
            Connectez-vous pour gérer vos coordonnées de livraison, suivre vos commandes passées au Togo ou accéder à votre boutique.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openAuthModal('login', 'customer')}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register', 'customer')}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Créer un compte acheteur
            </button>
          </div>
        </div>

        {/* Direct order lookup even without login */}
        <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <Package className="w-4 h-4 text-[#0F5132]" />
            <span>Suivre une commande sans connexion</span>
          </h2>
          <form onSubmit={handleTrackingLookup} className="flex gap-2">
            <input
              type="text"
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              placeholder="Code commande (ex: MN-7842)"
              className="flex-1 min-h-[44px] px-3.5 text-xs font-mono uppercase bg-[#FCFBF7] border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Suivre</span>
            </button>
          </form>
        </div>

        {/* Favorites even without login */}
        {renderFavoritesCard()}
      </div>
    );
  }

  const userOrders = orders
    .filter((o) => o.customerId === firebaseUser.uid)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);

    if (!displayName.trim()) {
      setProfileError('Veuillez indiquer votre nom complet.');
      return;
    }

    let finalPhone = phoneNumber.trim();
    if (finalPhone) {
      const check = validateTogolesePhone(finalPhone);
      if (!check.isValid) {
        setProfileError('Numéro togolais invalide (8 chiffres attendus, ex: +228 90 12 34 56).');
        return;
      }
      finalPhone = check.cleaned;
    }

    setSaving(true);
    try {
      await updateUserProfile({
        displayName: displayName.trim(),
        phoneNumber: finalPhone
      });
      setPhoneNumber(finalPhone);
      setProfileSaved(true);
      showToast('✓ Profil mis à jour avec succès !');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Impossible de mettre à jour votre profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8">
      {/* Header Account Banner */}
      <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={currentUser.photoURL || MINISTORE_LOGO_URL}
            alt={currentUser.displayName}
            onError={(e) => {
              e.currentTarget.src = MINISTORE_LOGO_URL;
            }}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover bg-[#FDF4DE] border border-stone-200 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-stone-900 truncate">
                {currentUser.displayName}
              </h1>
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-[#0F5132] border border-emerald-200">
                {isAdmin ? 'Super-Admin' : isMerchant ? 'Commerçant' : 'Acheteur'}
              </span>
            </div>
            <p className="text-xs text-stone-500 truncate mt-0.5">{currentUser.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isMerchant && (
            <button
              type="button"
              onClick={() => navigateTo({ type: 'merchant_dashboard' })}
              className="min-h-[44px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <StoreIcon className="w-4 h-4" />
              <span>Espace Vendeur</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigateTo({ type: 'admin_dashboard' })}
              className="min-h-[44px] px-4 py-2 bg-[#EAB308] hover:bg-yellow-400 text-stone-950 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Super-Admin</span>
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigateTo({ type: 'home' });
            }}
            className="min-h-[44px] px-4 py-2 bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Profile Information Form */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-stone-200 shadow-xs space-y-4 h-fit">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[#0F5132]" />
              <span>Mes informations</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Préremplissent automatiquement vos commandes sur MINISTORE Togo.
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                Nom complet *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ex: Ablavi Mensah"
                className="w-full min-h-[44px] px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                Téléphone Togo (WhatsApp / Appel)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-3.5" />
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+228 90 12 34 56"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 border border-stone-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                Adresse e-mail
              </label>
              <input
                type="email"
                readOnly
                value={currentUser.email}
                className="w-full min-h-[44px] px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-500"
              />
            </div>

            {profileError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {profileError}
              </div>
            )}

            {profileSaved && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0F5132] font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Profil enregistré dans Firestore.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] py-2.5 px-4 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer mon profil'}</span>
            </button>
          </form>
        </div>

        {/* Right: Customer Orders & Quick Tracking */}
        <div className="lg:col-span-7 space-y-5">
          {/* Quick order lookup */}
          <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-stone-900">Rechercher un code de suivi</h2>
            <form onSubmit={handleTrackingLookup} className="flex gap-2">
              <input
                type="text"
                value={trackingQuery}
                onChange={(e) => setTrackingQuery(e.target.value)}
                placeholder="Ex: MN-7842"
                className="flex-1 min-h-[44px] px-3.5 text-xs font-mono uppercase bg-[#FCFBF7] border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Vérifier</span>
              </button>
            </form>
          </div>

          {/* Orders List */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-stone-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Mes commandes ({userOrders.length})
                </h2>
                <p className="text-xs text-stone-500">
                  Historique des commandes associées à votre compte
                </p>
              </div>
            </div>

            {userOrders.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <Package className="w-10 h-10 text-stone-300 mx-auto" />
                <p className="text-sm font-semibold text-stone-800">Aucune commande enregistrée sur ce compte</p>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  Parcourez les boutiques togolaises pour passer votre première commande, ou vérifiez un code reçu par SMS ci-dessus.
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'home' })}
                  className="min-h-[44px] px-5 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Découvrir les boutiques
                </button>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {userOrders.map((order) => {
                  const store = stores.find((s) => s.id === order.storeId);
                  const badge = STATUS_BADGE[order.status] || {
                    label: order.status,
                    classes: 'bg-stone-100 text-stone-700 border-stone-200'
                  };
                  return (
                    <div
                      key={order.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FCFBF7] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-stone-900">
                            #{order.orderCode}
                          </span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${badge.classes}`}>
                            {badge.label}
                          </span>
                          <span className="text-xs text-stone-500">
                            {store?.name || 'Boutique MINISTORE'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500">
                          {order.items.length} article{order.items.length > 1 ? 's' : ''} ·{' '}
                          <span className="font-mono font-bold text-stone-800 tabular-nums">
                            {formatXOF(order.totalXOF)}
                          </span>{' '}
                          · {new Date(order.createdAt).toLocaleDateString('fr-TG', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigateTo({ type: 'order_tracking', orderCode: order.orderCode })}
                        className="min-h-[40px] px-3.5 py-2 bg-stone-100 hover:bg-[#0F5132] text-stone-800 hover:text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                      >
                        <span>Suivre</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Favorites Section */}
          {renderFavoritesCard()}
        </div>
      </div>
    </div>
  );
};
