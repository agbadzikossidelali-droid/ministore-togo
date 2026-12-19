import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X
} from 'lucide-react';
import { FACEBOOK_LOGIN_ENABLED } from '../config/authConfig';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { MINISTORE_LOGO_URL } from '../lib/togoData';
import { UserRole } from '../types';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    authModalMode,
    authModalRole,
    closeAuthModal,
    loginWithGoogle,
    loginWithFacebook,
    loginWithEmail,
    registerWithEmail,
    resetPassword
  } = useAuth();

  const { navigateTo, showToast } = useStore();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot_password'>(authModalMode || 'login');
  const [role, setRole] = useState<UserRole>(authModalRole === 'merchant' ? 'merchant' : 'customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [isLoadingFacebook, setIsLoadingFacebook] = useState(false);
  const [isLoadingEmail, setIsLoadingEmail] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthModalOpen) {
      setMode(authModalMode || 'login');
      setRole(authModalRole === 'merchant' ? 'merchant' : 'customer');
      setErrorMessage(null);
      setResetSent(false);
    }
  }, [isAuthModalOpen, authModalMode, authModalRole]);

  if (!isAuthModalOpen) return null;

  const handleGoogleSignIn = async () => {
    setIsLoadingGoogle(true);
    setErrorMessage(null);

    try {
      const user = await loginWithGoogle(mode === 'register' ? role : undefined);
      showToast(`✓ Bienvenue ${user.displayName || user.email} !`);
      closeAuthModal();

      // Redirection vers son espace personnel
      if (user.role === 'admin') {
        navigateTo({ type: 'admin_dashboard' });
      } else if (user.role === 'merchant') {
        navigateTo({ type: 'merchant_dashboard' });
      } else {
        navigateTo({ type: 'home' });
      }
    } catch (err: any) {
      console.warn('Erreur Google Auth:', err);
      const code = err?.code || '';
      let msg = "Échec de l'authentification avec Google.";

      if (code === 'auth/account-exists-with-different-credential') {
        msg = FACEBOOK_LOGIN_ENABLED
          ? "Un compte existe déjà avec cette même adresse e-mail via une autre méthode (Facebook ou e-mail). Veuillez utiliser cette méthode."
          : "Un compte existe déjà avec cette même adresse e-mail. Connectez-vous avec votre adresse e-mail et mot de passe.";
      } else if (code === 'auth/user-cancelled' || code === 'auth/redirect-cancelled-by-user') {
        msg = "La connexion Google a été annulée. Veuillez réessayer ou vous connecter par e-mail.";
      } else if (code === 'auth/popup-closed-by-user') {
        msg = "La fenêtre de connexion Google a été fermée avant la finalisation. Veuillez réessayer.";
      } else if (code === 'auth/popup-blocked') {
        msg = "La fenêtre contextuelle a été bloquée par votre navigateur. Veuillez autoriser les pop-ups pour continuer avec Google.";
      } else if (code === 'auth/cancelled-popup-request') {
        msg = "Une seule tentative de connexion peut être traitée à la fois. Veuillez réessayer.";
      } else if (code === 'auth/unauthorized-domain') {
        msg = "La connexion rapide est temporairement indisponible sur ce domaine. Utilisez votre adresse e-mail ou réessayez plus tard.";
      } else if (code === 'auth/network-request-failed') {
        msg = "Impossible de joindre le service d'authentification. Vérifiez votre connexion Internet.";
      } else if (err?.message && !String(err.message).startsWith('Firebase:')) {
        msg = err.message;
      }

      setErrorMessage(msg);
    } finally {
      setIsLoadingGoogle(false);
    }
  };

  const handleFacebookSignIn = async () => {
    setIsLoadingFacebook(true);
    setErrorMessage(null);

    try {
      const user = await loginWithFacebook(mode === 'register' ? role : undefined);
      showToast(`✓ Bienvenue ${user.displayName || user.email} !`);
      closeAuthModal();

      // Redirection vers son espace personnel
      if (user.role === 'admin') {
        navigateTo({ type: 'admin_dashboard' });
      } else if (user.role === 'merchant') {
        navigateTo({ type: 'merchant_dashboard' });
      } else {
        navigateTo({ type: 'home' });
      }
    } catch (err: any) {
      console.warn('Erreur Facebook Auth:', err);
      const code = err?.code || '';
      let msg = "Échec de l'authentification avec Facebook.";

      if (code === 'auth/account-exists-with-different-credential') {
        msg = "Un compte existe déjà avec cette même adresse e-mail via Google (ou une autre méthode de connexion). Veuillez vous connecter avec Google.";
      } else if (code === 'auth/user-cancelled' || code === 'auth/redirect-cancelled-by-user') {
        msg = "Accès Facebook refusé ou annulé. Acceptez les autorisations demandées pour continuer, ou utilisez Google ou votre e-mail (si le problème persiste pour tous les utilisateurs, vérifiez le mode En ligne et les autorisations de l'app Meta).";
      } else if (code === 'auth/popup-closed-by-user') {
        msg = "La fenêtre de connexion Facebook a été fermée avant la finalisation. Veuillez réessayer.";
      } else if (code === 'auth/popup-blocked') {
        msg = "La fenêtre contextuelle a été bloquée par votre navigateur. Veuillez autoriser les pop-ups pour continuer avec Facebook.";
      } else if (code === 'auth/cancelled-popup-request') {
        msg = "Une seule tentative de connexion peut être traitée à la fois. Veuillez réessayer.";
      } else if (code === 'auth/unauthorized-domain') {
        msg = "Ce domaine d'hébergement doit être autorisé dans la console Firebase (Authentication > Paramètres > Domaines autorisés).";
      } else if (code === 'auth/operation-not-allowed') {
        msg = "Le fournisseur Facebook n'est pas encore activé dans votre console Firebase. Rendez-vous dans Firebase Console > Authentication > Sign-in method > Facebook pour l'activer avec votre App ID Facebook.";
      } else if (code === 'auth/network-request-failed') {
        msg = "Impossible de joindre les serveurs Meta / Firebase. Vérifiez votre connexion Internet.";
      } else if (err?.message) {
        msg = err.message;
      }

      setErrorMessage(msg);
    } finally {
      setIsLoadingFacebook(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setErrorMessage("Veuillez saisir une adresse e-mail valide.");
      return;
    }

    if (!password || password.length < 6) {
      setErrorMessage("Le mot de passe doit comporter au moins 6 caractères.");
      return;
    }

    setIsLoadingEmail(true);
    setErrorMessage(null);

    try {
      let user;
      if (mode === 'register') {
        user = await registerWithEmail(email.trim(), password, name.trim(), role);
        showToast(`✓ Compte créé avec succès ! Bienvenue ${user.displayName}.`);
      } else {
        user = await loginWithEmail(email.trim(), password);
        showToast(`✓ Bon retour parmi nous, ${user.displayName} !`);
      }

      closeAuthModal();

      if (user.role === 'admin') {
        navigateTo({ type: 'admin_dashboard' });
      } else if (user.role === 'merchant') {
        navigateTo({ type: 'merchant_dashboard' });
      } else {
        navigateTo({ type: 'home' });
      }
    } catch (err: any) {
      console.warn('Erreur Firebase Auth Email:', err);
      const code = err?.code || '';
      let msg = "Erreur lors de l'authentification.";

      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/user-not-found') {
        msg = "Adresse e-mail ou mot de passe incorrect.";
      } else if (code === 'auth/email-already-in-use') {
        msg = "Cette adresse e-mail est déjà associée à un compte. Veuillez vous connecter.";
      } else if (code === 'auth/weak-password') {
        msg = "Le mot de passe doit comporter au moins 6 caractères.";
      } else if (code === 'auth/invalid-email') {
        msg = "Format d'adresse e-mail invalide.";
      } else if (code === 'auth/too-many-requests') {
        msg = "Trop de tentatives infructueuses. Veuillez patienter un instant.";
      } else if (err?.message) {
        msg = err.message;
      }

      setErrorMessage(msg);
    } finally {
      setIsLoadingEmail(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setErrorMessage("Veuillez saisir une adresse e-mail valide.");
      return;
    }

    setIsLoadingEmail(true);
    setErrorMessage(null);

    try {
      await resetPassword(email.trim());
      setResetSent(true);
      showToast("✓ E-mail de réinitialisation envoyé ! Vérifiez votre boîte de réception.");
    } catch (err: any) {
      console.warn('Erreur resetPassword:', err);
      const code = err?.code || '';
      let msg = "Impossible d'envoyer l'e-mail de réinitialisation.";
      if (code === 'auth/user-not-found') {
        msg = "Aucun compte n'est associé à cette adresse e-mail.";
      } else if (code === 'auth/invalid-email') {
        msg = "Format d'adresse e-mail invalide.";
      } else if (err?.message) {
        msg = err.message;
      }
      setErrorMessage(msg);
    } finally {
      setIsLoadingEmail(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header decoration */}
        <div className="bg-gradient-to-r from-[#0F5132] via-[#0B3D25] to-[#082B1A] p-6 text-white text-center relative">
          <button
            onClick={closeAuthModal}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>

          <img
            src={MINISTORE_LOGO_URL}
            alt="Logo MINISTORE Togo"
            className="w-14 h-14 rounded-2xl object-contain bg-[#FDF4DE] p-1.5 mx-auto mb-3 shadow-lg border-2 border-white/40"
          />

          <h3 className="text-xl font-bold tracking-tight">
            {mode === 'login'
              ? 'Connexion à MINISTORE Togo'
              : mode === 'register'
              ? 'Rejoindre MINISTORE Togo'
              : 'Récupération de mot de passe'}
          </h3>
          <p className="text-xs text-emerald-100 mt-1">
            {mode === 'login'
              ? 'Accédez à vos boutiques, stocks et commandes'
              : 'Lancez votre boutique en ligne sans commission'}
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {mode === 'forgot_password' ? (
            <div className="space-y-4">
              <div className="p-3.5 bg-emerald-50/80 rounded-xl border border-emerald-200 text-xs text-emerald-950 leading-relaxed">
                Saisissez l'adresse e-mail de votre compte MINISTORE Togo. Vous recevrez un lien sécurisé pour réinitialiser votre mot de passe.
              </div>

              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold leading-snug">{errorMessage}</p>
                  </div>
                </div>
              )}

              {resetSent ? (
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 space-y-3 text-center">
                  <CheckCircle className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="font-bold">E-mail envoyé avec succès !</p>
                  <p className="text-slate-600">
                    Vérifiez votre boîte de réception (et vos spams) à l'adresse <strong>{email}</strong> puis suivez le lien reçu.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setResetSent(false);
                      setErrorMessage(null);
                    }}
                    className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    Retour à la connexion
                  </button>
                </div>
              ) : (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Votre adresse e-mail
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="votre.email@gmail.com"
                        className="w-full text-xs pl-9 pr-3 py-2.5 border border-stone-300 rounded-xl focus:ring-2 focus:ring-[#0F5132]/25 focus:border-[#0F5132] outline-none"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoadingEmail}
                    className="w-full py-2.5 px-4 bg-[#0F5132] hover:bg-[#0A3822] text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isLoadingEmail ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <span>Envoyer le lien de réinitialisation</span>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setErrorMessage(null);
                      }}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      ← Annuler et revenir à la connexion
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <>
              {/* Tabs: Se connecter vs S'inscrire */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage(null);
              }}
              className={`py-2 rounded-lg transition-all ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage(null);
              }}
              className={`py-2 rounded-lg transition-all ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Créer un compte
            </button>
          </div>

          {/* Role selection for registration */}
          {mode === 'register' && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Type de compte
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setRole('merchant')}
                  className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    role === 'merchant'
                      ? 'border-[#0F5132] bg-emerald-50/70 ring-2 ring-[#0F5132]/20 text-[#0F5132] font-bold'
                      : 'border-stone-200 hover:border-stone-300 text-stone-600 bg-white'
                  }`}
                >
                  <Store className={`w-4 h-4 shrink-0 mt-0.5 ${role === 'merchant' ? 'text-[#0F5132]' : 'text-stone-400'}`} />
                  <div>
                    <p className="font-semibold leading-tight">Commerçant</p>
                    <p className="text-[10px] text-stone-500 font-normal mt-0.5">Vendre au Togo</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('customer')}
                  className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all ${
                    role === 'customer'
                      ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-600/20 text-emerald-900 font-bold'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                  }`}
                >
                  <ShoppingBag className={`w-4 h-4 shrink-0 mt-0.5 ${role === 'customer' ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <div>
                    <p className="font-semibold leading-tight">Acheteur</p>
                    <p className="text-[10px] text-slate-500 font-normal mt-0.5">Commander</p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Error Message Banner */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold leading-snug">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Social Auth Providers (Google & Facebook) */}
          <div className="space-y-2.5">
            {/* 1. Google Button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoadingGoogle || isLoadingFacebook}
              className="w-full py-3.5 px-4 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-800 font-bold text-sm rounded-xl border-2 border-slate-200 hover:border-slate-300 shadow-xs hover:shadow-sm transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
            >
              {isLoadingGoogle ? (
                <div className="w-5 h-5 border-2 border-slate-300 border-t-blue-600 rounded-full animate-spin" />
              ) : (
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              )}
              <span>{isLoadingGoogle ? 'Connexion en cours...' : 'Continuer avec Google'}</span>
            </button>

            {/* 2. Facebook Button (masqué par défaut en v1 jusqu'à validation Meta Live) */}
            {FACEBOOK_LOGIN_ENABLED && (
              <button
                type="button"
                onClick={handleFacebookSignIn}
                disabled={isLoadingGoogle || isLoadingFacebook}
                className="w-full py-3.5 px-4 bg-[#1877F2] hover:bg-[#166fe5] active:bg-[#1465d2] text-white font-bold text-sm rounded-xl shadow-xs hover:shadow-sm transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
              >
                {isLoadingFacebook ? (
                  <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                )}
                <span>{isLoadingFacebook ? 'Connexion en cours...' : 'Continuer avec Facebook'}</span>
              </button>
            )}

            <p className="text-[11px] text-stone-500 text-center">
              Connexion rapide et sécurisée. Vos boutiques et commandes sont conservées.
            </p>
          </div>

          {/* Divider */}
          <div className="relative flex items-center justify-center my-3">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-[11px] uppercase tracking-wider font-semibold text-slate-400 shrink-0">
              ou par e-mail
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nom ou Raison sociale
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Délali Boutique ou Ablavi"
                    className="w-full text-xs pl-9 pr-3 py-2.5 border border-stone-300 rounded-xl focus:ring-2 focus:ring-[#0F5132]/25 focus:border-[#0F5132] outline-none"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="votre.email@gmail.com"
                  autoComplete="email"
                  className="w-full text-xs pl-9 pr-3 py-2.5 border border-stone-300 rounded-xl focus:ring-2 focus:ring-[#0F5132]/25 focus:border-[#0F5132] outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 caractères"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={6}
                  className="w-full text-xs pl-9 pr-9 py-2.5 border border-stone-300 rounded-xl focus:ring-2 focus:ring-[#0F5132]/25 focus:border-[#0F5132] outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute right-2 top-2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot_password');
                    setErrorMessage(null);
                    setResetSent(false);
                  }}
                  className="text-[11px] text-[#0F5132] hover:text-[#0A3822] font-semibold cursor-pointer"
                >
                  Mot de passe oublié ?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoadingEmail}
              className="w-full py-2.5 px-4 bg-[#0F5132] hover:bg-[#0A3822] text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoadingEmail ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Accéder à mon espace' : 'Créer mon compte'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>
          </>
          )}

          {/* Security guarantee */}
          <div className="pt-2 border-t border-stone-100 flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0F5132]" />
            <span>Connexion chiffrée · Données protégées au Togo</span>
          </div>
        </div>
      </div>
    </div>
  );
};
