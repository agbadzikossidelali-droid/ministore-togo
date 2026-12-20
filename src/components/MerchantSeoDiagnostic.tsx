import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Link2,
  MessageCircle,
  Search,
  Share2,
  Sparkles,
  XCircle
} from 'lucide-react';
import {
  computeMerchantSeoDiagnostic,
  validateSafeSocialUrl,
  type MerchantSocialLinks,
  type SeoDiagnosticActionId
} from '../config/seoDiagnostic';
import { buildProductSeoMeta, buildStoreSeoMeta } from '../lib/seoMetaBuilders';
import { DEFAULT_PRODUCT_IMAGE_URL, MINISTORE_LOGO_URL } from '../lib/togoData';
import type { Product, Store, StoreSocialLinks } from '../types';

const SOCIAL_STORAGE_PREFIX = 'ministore_seo_socials_v1_';

function loadStoredSocials(storeId: string): MerchantSocialLinks {
  if (!storeId || typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${SOCIAL_STORAGE_PREFIX}${storeId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const rec = parsed as Record<string, unknown>;
    const clean: MerchantSocialLinks = {};
    for (const key of ['facebook', 'instagram', 'tiktok'] as const) {
      if (typeof rec[key] === 'string') {
        const validated = validateSafeSocialUrl(key, rec[key]);
        if (validated) clean[key] = validated;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveStoredSocials(storeId: string, links: MerchantSocialLinks): void {
  if (!storeId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${SOCIAL_STORAGE_PREFIX}${storeId}`, JSON.stringify(links));
  } catch {
    // Ignore storage quota errors
  }
}

function resolveInitialSocials(store: Store): MerchantSocialLinks {
  const fromStore = store.socialLinks;
  const hasStoreLinks = Boolean(
    fromStore && (fromStore.facebook || fromStore.instagram || fromStore.tiktok)
  );
  if (hasStoreLinks) {
    const clean: MerchantSocialLinks = {};
    for (const key of ['facebook', 'instagram', 'tiktok'] as const) {
      const raw = fromStore?.[key];
      if (typeof raw === 'string' && raw.trim()) {
        const validated = validateSafeSocialUrl(key, raw);
        if (validated) clean[key] = validated;
      }
    }
    return clean;
  }
  return loadStoredSocials(store.id);
}

function scoreScaleClass(score: number): string {
  if (score <= 5) return 'scale-x-0';
  if (score <= 15) return 'scale-x-10';
  if (score <= 25) return 'scale-x-20';
  if (score <= 35) return 'scale-x-30';
  if (score <= 45) return 'scale-x-40';
  if (score <= 55) return 'scale-x-50';
  if (score <= 65) return 'scale-x-60';
  if (score <= 75) return 'scale-x-70';
  if (score <= 85) return 'scale-x-80';
  if (score <= 95) return 'scale-x-90';
  return 'scale-x-100';
}

export interface MerchantSeoDiagnosticProps {
  id?: string;
  store: Store;
  storeProducts: Product[];
  mode?: 'full' | 'compact';
  onAction: (actionId: SeoDiagnosticActionId) => void;
  onApplySuggestedDescription?: (description: string) => void;
  onSaveSocialLinks?: (links: StoreSocialLinks) => Promise<void> | void;
  onOpenFullDiagnostic?: () => void;
  onNotify?: (message: string) => void;
}

export const MerchantSeoDiagnostic: React.FC<MerchantSeoDiagnosticProps> = ({
  id,
  store,
  storeProducts,
  mode = 'full',
  onAction,
  onApplySuggestedDescription,
  onSaveSocialLinks,
  onOpenFullDiagnostic,
  onNotify
}) => {
  const [socialLinks, setSocialLinks] = useState<MerchantSocialLinks>(() =>
    resolveInitialSocials(store)
  );
  const [isEditingSocials, setIsEditingSocials] = useState(false);
  const [draftFb, setDraftFb] = useState('');
  const [draftIg, setDraftIg] = useState('');
  const [draftTt, setDraftTt] = useState('');
  const [socialError, setSocialError] = useState<string | null>(null);
  const [savingSocials, setSavingSocials] = useState(false);

  const [previewTargetId, setPreviewTargetId] = useState<'store' | string>('store');
  const [previewImgError, setPreviewImgError] = useState(false);
  const [copiedField, setCopiedField] = useState<'desc' | 'wa' | 'url' | null>(null);

  useEffect(() => {
    const loaded = resolveInitialSocials(store);
    setSocialLinks(loaded);
    setDraftFb(loaded.facebook || '');
    setDraftIg(loaded.instagram || '');
    setDraftTt(loaded.tiktok || '');
    setSocialError(null);
    setPreviewTargetId('store');
  }, [
    store.id,
    store.socialLinks?.facebook,
    store.socialLinks?.instagram,
    store.socialLinks?.tiktok
  ]);

  const publicOrigin = useMemo(() => {
    if (typeof window === 'undefined') return 'https://ministore-togo.ai.studio';
    const host = window.location.hostname.toLowerCase();
    if (host === 'ministore-togo.ai.studio' || host === 'www.ministore-togo.ai.studio') {
      return 'https://ministore-togo.ai.studio';
    }
    return window.location.origin;
  }, []);

  const diagnostic = useMemo(
    () =>
      computeMerchantSeoDiagnostic({
        store,
        products: storeProducts,
        socialLinks,
        origin: publicOrigin
      }),
    [store, storeProducts, socialLinks, publicOrigin]
  );

  const publishedProducts = useMemo(
    () => storeProducts.filter((p) => p.isPublished),
    [storeProducts]
  );

  const activePreviewMeta = useMemo(() => {
    if (previewTargetId !== 'store') {
      const prod = publishedProducts.find((p) => p.id === previewTargetId);
      if (prod) {
        return buildProductSeoMeta(prod, store, publicOrigin);
      }
    }
    return buildStoreSeoMeta(store, publicOrigin);
  }, [previewTargetId, publishedProducts, store, publicOrigin]);

  useEffect(() => {
    setPreviewImgError(false);
  }, [activePreviewMeta.ogImage]);

  const handleCopyText = async (value: string, field: 'desc' | 'wa' | 'url', toastMsg: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedField(field);
      onNotify?.(toastMsg);
      window.setTimeout(() => setCopiedField(null), 2400);
    } catch {
      onNotify?.('Impossible de copier automatiquement sur cet appareil.');
    }
  };

  const handleSaveSocials = async () => {
    const fb = validateSafeSocialUrl('facebook', draftFb);
    if (fb === null) {
      setSocialError('Lien Facebook invalide : utilisez une adresse complète https://www.facebook.com/votre-page');
      return;
    }
    const ig = validateSafeSocialUrl('instagram', draftIg);
    if (ig === null) {
      setSocialError('Lien Instagram invalide : utilisez https://www.instagram.com/votre-compte');
      return;
    }
    const tt = validateSafeSocialUrl('tiktok', draftTt);
    if (tt === null) {
      setSocialError('Lien TikTok invalide : utilisez https://www.tiktok.com/@votre-compte');
      return;
    }
    const next: MerchantSocialLinks = {};
    if (fb) next.facebook = fb;
    if (ig) next.instagram = ig;
    if (tt) next.tiktok = tt;
    setSocialError(null);
    setSavingSocials(true);
    try {
      if (onSaveSocialLinks) {
        await onSaveSocialLinks(next);
      }
      setSocialLinks(next);
      saveStoredSocials(store.id, next);
      setIsEditingSocials(false);
      if (!onSaveSocialLinks) {
        onNotify?.('Liens réseaux sociaux enregistrés dans votre diagnostic SEO.');
      }
    } catch (err) {
      setSocialError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer vos liens réseaux sociaux pour le moment.'
      );
    } finally {
      setSavingSocials(false);
    }
  };

  const handleItemAction = (actionId: SeoDiagnosticActionId) => {
    if (actionId === 'edit_socials') {
      setDraftFb(socialLinks.facebook || '');
      setDraftIg(socialLinks.instagram || '');
      setDraftTt(socialLinks.tiktok || '');
      setSocialError(null);
      setIsEditingSocials(true);
      return;
    }
    onAction(actionId);
  };

  const scoreToneClass =
    diagnostic.score >= 85
      ? 'text-[#0F5132]'
      : diagnostic.score >= 65
      ? 'text-emerald-700'
      : diagnostic.score >= 40
      ? 'text-amber-700'
      : 'text-rose-700';

  const barToneClass =
    diagnostic.score >= 65
      ? 'bg-[#0F5132]'
      : diagnostic.score >= 40
      ? 'bg-amber-500'
      : 'bg-rose-500';

  // Compact card for Vue d'ensemble
  if (mode === 'compact') {
    const topPriority = diagnostic.checks.find((c) => c.status !== 'ok') ?? null;
    return (
      <section
        aria-label="Score SEO et visibilité Google WhatsApp"
        className="bg-white rounded-2xl border border-stone-200 px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="min-w-0 space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
              <Search className="w-3.5 h-3.5 text-[#0F5132]" />
              <span>Diagnostic SEO (Google & WhatsApp)</span>
            </span>
            <span className="text-stone-300" aria-hidden="true">·</span>
            <span className={`font-mono font-bold tabular-nums ${scoreToneClass}`}>
              {diagnostic.score}/100 ({diagnostic.gradeLabel})
            </span>
            <span className="text-stone-300 hidden sm:inline" aria-hidden="true">·</span>
            <span className="text-stone-500 tabular-nums hidden sm:inline">
              {diagnostic.passedCount}/{diagnostic.totalChecks} critères validés
            </span>
          </div>
          <div className="h-1.5 w-full max-w-md bg-stone-100 rounded-full overflow-hidden">
            <div
              className={`h-full w-full rounded-full origin-left transition-transform duration-300 ${barToneClass} ${scoreScaleClass(
                diagnostic.score
              )}`}
            />
          </div>
          <p className="text-xs text-stone-600">
            {topPriority
              ? `Priorité : ${topPriority.label} — ${topPriority.summary}.`
              : 'Votre boutique et vos aperçus WhatsApp / Google sont prêts à être partagés.'}
          </p>
        </div>

        {onOpenFullDiagnostic && (
          <button
            type="button"
            onClick={onOpenFullDiagnostic}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
          >
            <span>Optimiser ma visibilité</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#0F5132]" />
          </button>
        )}
      </section>
    );
  }

  // Full diagnostic card for Paramètres tab
  const displayDomain = (() => {
    try {
      const u = new URL(activePreviewMeta.canonicalUrl);
      return `${u.hostname}${u.pathname === '/' ? '' : u.pathname}`;
    } catch {
      return `ministore-togo.ai.studio/boutique/${store.slug}`;
    }
  })();

  const displayHostUpper = (() => {
    try {
      return new URL(activePreviewMeta.canonicalUrl).hostname.toUpperCase();
    } catch {
      return 'MINISTORE-TOGO.AI.STUDIO';
    }
  })();

  return (
    <section
      id={id}
      aria-labelledby="seo-diagnostic-title"
      className="bg-white rounded-2xl border border-stone-200 overflow-hidden scroll-mt-6"
    >
      {/* Header & Score */}
      <div className="px-5 sm:px-6 py-5 border-b border-stone-100 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
              <span className="font-semibold text-[#0F5132] inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" />
                <span>Diagnostic SEO & Partage social</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-stone-700 font-semibold">
                {diagnostic.passedCount}/{diagnostic.totalChecks} critères validés
              </span>
              <span aria-hidden="true">·</span>
              <span>Google, WhatsApp & Facebook</span>
            </div>
            <h3
              id="seo-diagnostic-title"
              className="text-base sm:text-lg font-bold text-stone-900 mt-1"
            >
              Optimisez la découvrabilité de votre boutique
            </h3>
            <p className="text-xs text-stone-600 mt-0.5 leading-relaxed max-w-2xl">
              Vérification instantanée de votre nom, description, visuels Open Graph, localisation au Togo,
              réseaux sociaux et fiches produits publiées.
            </p>
          </div>

          <div className="flex items-baseline gap-1.5 shrink-0 sm:text-right">
            <span className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums ${scoreToneClass}`}>
              {diagnostic.score}
            </span>
            <span className="text-xs font-mono text-stone-400">/ {diagnostic.maxScore}</span>
            <span className={`ml-1.5 text-xs font-semibold ${scoreToneClass}`}>
              {diagnostic.gradeLabel}
            </span>
          </div>
        </div>

        <div
          className="h-2 w-full bg-stone-100 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={diagnostic.score}
          aria-valuemin={0}
          aria-valuemax={diagnostic.maxScore}
          aria-label={`Score SEO : ${diagnostic.score} sur 100`}
        >
          <div
            className={`h-full w-full rounded-full origin-left transition-transform duration-300 ${barToneClass} ${scoreScaleClass(
              diagnostic.score
            )}`}
          />
        </div>
      </div>

      {/* Checklist Grid */}
      <ul className="divide-y divide-stone-100">
        {diagnostic.checks.map((check) => (
          <li
            key={check.id}
            className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="flex items-start gap-3 min-w-0">
              {check.status === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" aria-label="Validé" />
              ) : check.status === 'warn' ? (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-label="À améliorer" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-label="Manquant" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-xs font-semibold text-stone-900">{check.label}</span>
                  <span className="font-mono text-[11px] text-stone-400 tabular-nums">
                    {check.points}/{check.maxPoints} pts
                  </span>
                </div>
                <p className="text-xs text-stone-600 mt-0.5">{check.summary}</p>
                {check.status !== 'ok' && (
                  <p className="text-[11px] text-stone-500 mt-0.5">{check.suggestion}</p>
                )}
              </div>
            </div>

            {check.actionId && check.actionLabel && (
              <button
                type="button"
                onClick={() => handleItemAction(check.actionId!)}
                className={`self-start sm:self-center ml-7 sm:ml-0 px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                  check.status === 'ok'
                    ? 'text-stone-600 hover:bg-stone-100'
                    : 'text-[#0F5132] bg-emerald-50 hover:bg-emerald-100'
                }`}
              >
                {check.actionLabel}
              </button>
            )}
          </li>
        ))}
      </ul>

      {/* Social Links Inline Editor (persisted to Firestore, strict HTTPS allowlist) */}
      {isEditingSocials && (
        <div className="px-5 sm:px-6 py-4 bg-[#FCFBF7] border-t border-stone-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-stone-900 inline-flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#0F5132]" />
              <span>Vos pages réseaux sociaux (affichées publiquement sur votre boutique)</span>
            </h4>
            <button
              type="button"
              onClick={() => setIsEditingSocials(false)}
              className="text-xs text-stone-500 hover:text-stone-900 cursor-pointer"
            >
              Fermer
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-stone-700 mb-1">
                Page Facebook (HTTPS)
              </label>
              <input
                type="url"
                value={draftFb}
                onChange={(e) => setDraftFb(e.target.value)}
                placeholder="https://www.facebook.com/maboutique"
                className="w-full text-xs px-3 py-2 bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0F5132]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-700 mb-1">
                Compte Instagram (HTTPS)
              </label>
              <input
                type="url"
                value={draftIg}
                onChange={(e) => setDraftIg(e.target.value)}
                placeholder="https://www.instagram.com/maboutique"
                className="w-full text-xs px-3 py-2 bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0F5132]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-700 mb-1">
                Compte TikTok (HTTPS)
              </label>
              <input
                type="url"
                value={draftTt}
                onChange={(e) => setDraftTt(e.target.value)}
                placeholder="https://www.tiktok.com/@maboutique"
                className="w-full text-xs px-3 py-2 bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0F5132]"
              />
            </div>
          </div>
          {socialError && <p className="text-xs text-rose-700 font-medium">{socialError}</p>}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditingSocials(false)}
              disabled={savingSocials}
              className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                void handleSaveSocials();
              }}
              disabled={savingSocials}
              className="px-4 py-1.5 bg-[#0F5132] hover:bg-[#0A3822] disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {savingSocials ? 'Enregistrement...' : 'Enregistrer les liens'}
            </button>
          </div>
        </div>
      )}

      {/* Automatic Suggestions (Description + WhatsApp message + local keywords) */}
      <div className="px-5 sm:px-6 py-5 bg-[#FCFBF7] border-t border-stone-100 space-y-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
          <Sparkles className="w-3.5 h-3.5 text-[#0F5132]" />
          <span>Suggestions automatiques pour Google & WhatsApp</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Suggested SEO Description */}
          <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                <span className="font-semibold text-stone-800">Description SEO recommandée</span>
                <span className="font-mono tabular-nums">
                  {diagnostic.suggestedDescription.length} car.
                </span>
              </div>
              <p className="text-xs text-stone-700 leading-relaxed">
                {diagnostic.suggestedDescription}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onApplySuggestedDescription && (
                <button
                  type="button"
                  onClick={() => {
                    onApplySuggestedDescription(diagnostic.suggestedDescription);
                    onNotify?.('Description pré-remplie ci-dessous. Cliquez sur Enregistrer pour publier.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <span>Appliquer dans le formulaire</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    diagnostic.suggestedDescription,
                    'desc',
                    'Description SEO copiée dans le presse-papier.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                {copiedField === 'desc' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span className="text-[#0F5132]">Copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Suggested WhatsApp / Facebook Share Post */}
          <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                <span className="font-semibold text-stone-800 inline-flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5 text-[#0F5132]" />
                  <span>Texte prêt pour Statut WhatsApp / Facebook</span>
                </span>
              </div>
              <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-line">
                {diagnostic.suggestedWhatsAppShare}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    diagnostic.suggestedWhatsAppShare,
                    'wa',
                    'Message prêt pour WhatsApp & Facebook copié !'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {copiedField === 'wa' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span className="text-[#0F5132]">Message copié</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span>Copier le message</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Local keywords */}
        {diagnostic.suggestedKeywords.length > 0 && (
          <p className="text-[11px] text-stone-600">
            <span className="font-semibold text-stone-800">Mots-clés locaux utiles à intégrer :</span>{' '}
            {diagnostic.suggestedKeywords.join(' · ')}
          </p>
        )}
      </div>

      {/* Live Google & WhatsApp / Facebook Previews */}
      <div className="px-5 sm:px-6 py-5 border-t border-stone-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h4 className="text-xs font-bold text-stone-900">
              Aperçu en direct de vos partages (Google & WhatsApp / Facebook)
            </h4>
            <p className="text-[11px] text-stone-500">
              Testez le rendu exact de votre boutique ou d’un article publié.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Choisir la page à prévisualiser"
              value={previewTargetId}
              onChange={(e) => setPreviewTargetId(e.target.value)}
              className="text-xs px-3 py-1.5 bg-white border border-stone-300 rounded-lg text-stone-800 max-w-[240px]"
            >
              <option value="store">Page boutique (/boutique/{store.slug})</option>
              {publishedProducts.slice(0, 25).map((p) => (
                <option key={p.id} value={p.id}>
                  Produit : {p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                handleCopyText(
                  activePreviewMeta.canonicalUrl,
                  'url',
                  'Lien canonique copié !'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-stone-300 hover:bg-stone-100 rounded-lg text-xs font-medium text-stone-700 shrink-0 cursor-pointer"
              title="Copier l’URL canonique"
            >
              {copiedField === 'url' ? (
                <Check className="w-3.5 h-3.5 text-[#0F5132]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Lien</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Google Result Preview */}
          <div className="p-4 rounded-xl border border-stone-200 bg-white space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 mb-2">
              Résultat Google
            </p>
            <p className="text-[11px] text-stone-600 truncate">{displayDomain}</p>
            <p className="text-sm font-semibold text-[#1a0dab] leading-snug line-clamp-2">
              {activePreviewMeta.title}
            </p>
            <p className="text-xs text-stone-600 leading-relaxed line-clamp-3">
              {activePreviewMeta.description}
            </p>
            {activePreviewMeta.productMeta && (
              <p className="text-[11px] text-stone-500 pt-1 font-mono tabular-nums">
                {activePreviewMeta.productMeta.priceAmount} XOF ·{' '}
                {activePreviewMeta.productMeta.availability === 'in stock'
                  ? 'En stock'
                  : 'Rupture de stock'}
              </p>
            )}
          </div>

          {/* WhatsApp / Facebook Open Graph Card Preview */}
          <div className="rounded-xl border border-stone-200 bg-stone-50 overflow-hidden">
            <div className="px-4 py-1.5 border-b border-stone-200/80 bg-white">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Carte WhatsApp & Facebook (Open Graph)
              </p>
            </div>
            <div className="aspect-video w-full bg-stone-200 overflow-hidden">
              {!previewImgError ? (
                <img
                  src={activePreviewMeta.ogImage}
                  alt={activePreviewMeta.ogImageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={previewTargetId === 'store' ? MINISTORE_LOGO_URL : DEFAULT_PRODUCT_IMAGE_URL}
                  alt={activePreviewMeta.ogImageAlt}
                  className="w-full h-full object-contain bg-[#F7F2E8] p-6"
                />
              )}
            </div>
            <div className="p-3.5 space-y-1">
              <p className="text-[10px] font-mono text-stone-500 tracking-wide truncate">
                {displayHostUpper}
              </p>
              <p className="text-xs font-bold text-stone-900 line-clamp-2">
                {activePreviewMeta.title}
              </p>
              <p className="text-[11px] text-stone-600 line-clamp-2 leading-relaxed">
                {activePreviewMeta.description}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
