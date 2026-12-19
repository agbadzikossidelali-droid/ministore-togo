import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import tutoFloozImg from '../assets/images/tuto_flooz_payments_1796470715037.jpg';
import tutoStockImg from '../assets/images/tuto_stock_management_1796470716901.jpg';
import tutoWhatsappImg from '../assets/images/tuto_whatsapp_delivery_1796470717000.jpg';
import tutoShareImg from '../assets/images/tuto_storefront_share_1796470718494.jpg';
import {
  buildMerchantTutorials,
  filterMerchantTutorials,
  parseSafeTutorialVideoUrl,
  TUTORIAL_CATEGORIES,
  type MerchantTutorial,
  type TutorialActionId,
  type TutorialCategory,
  type TutorialId
} from '../config/merchantTutorials';
import type { Store } from '../types';

const WATCHED_STORAGE_PREFIX = 'ministore_tutorials_watched_';
const CUSTOM_URLS_STORAGE_KEY = 'ministore_tutorial_custom_urls_v1';

const TUTORIAL_COVERS: Record<TutorialId, { src: string; alt: string }> = {
  'flooz-payments': {
    src: tutoFloozImg,
    alt: 'Commerçante togolaise utilisant son smartphone au comptoir pour encaisser via Flooz et Mixx'
  },
  'stock-management': {
    src: tutoStockImg,
    alt: 'Commerçante vérifiant l’inventaire et les étagères organisées de sa boutique'
  },
  'whatsapp-delivery': {
    src: tutoWhatsappImg,
    alt: 'Colis prêts à être livrés posés à côté d’un smartphone sur une table en bois'
  },
  'storefront-share': {
    src: tutoShareImg,
    alt: 'Smartphone posé sur un comptoir de boutique à côté de tissus et sacs artisanaux'
  }
};

function loadWatchedIds(storeId: string): TutorialId[] {
  if (!storeId || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${WATCHED_STORAGE_PREFIX}${storeId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is TutorialId => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveWatchedIds(storeId: string, ids: TutorialId[]): void {
  if (!storeId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${WATCHED_STORAGE_PREFIX}${storeId}`, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

function loadCustomUrls(): Partial<Record<TutorialId, string>> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CUSTOM_URLS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Partial<Record<TutorialId, string>> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string' && parseSafeTutorialVideoUrl(v)) {
        clean[k as TutorialId] = v.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveCustomUrls(urls: Partial<Record<TutorialId, string>>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_URLS_STORAGE_KEY, JSON.stringify(urls));
  } catch {
    // Ignore storage quota errors
  }
}

function quantizedScaleClass(ratio: number): string {
  if (ratio <= 0.05) return 'scale-x-0';
  if (ratio <= 0.15) return 'scale-x-10';
  if (ratio <= 0.25) return 'scale-x-20';
  if (ratio <= 0.35) return 'scale-x-30';
  if (ratio <= 0.45) return 'scale-x-40';
  if (ratio <= 0.55) return 'scale-x-50';
  if (ratio <= 0.65) return 'scale-x-60';
  if (ratio <= 0.75) return 'scale-x-70';
  if (ratio <= 0.85) return 'scale-x-80';
  if (ratio <= 0.95) return 'scale-x-90';
  return 'scale-x-100';
}

function canUseSpeechSynthesis(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export interface TutorialOpenRequest {
  id: TutorialId;
  openLinkEditor?: boolean;
  nonce: number;
}

export interface LearnMinistoreSectionProps {
  store: Pick<
    Store,
    'id' | 'name' | 'slug' | 'whatsappNumber' | 'floozNumber' | 'mixxNumber'
  >;
  maxProducts: number;
  maxImagesPerProduct: number;
  planLabel: string;
  isPilotPaymentsDisabled: boolean;
  mode?: 'full' | 'compact';
  modalOnly?: boolean;
  externalOpenRequest?: TutorialOpenRequest | null;
  onExternalRequestHandled?: () => void;
  onAction: (actionId: TutorialActionId) => void;
  onOpenLearningHub?: () => void;
}

export const LearnMinistoreSection: React.FC<LearnMinistoreSectionProps> = ({
  store,
  maxProducts,
  maxImagesPerProduct,
  planLabel,
  isPilotPaymentsDisabled,
  mode = 'full',
  modalOnly = false,
  externalOpenRequest = null,
  onExternalRequestHandled,
  onAction,
  onOpenLearningHub
}) => {
  const [selectedCategory, setSelectedCategory] = useState<TutorialCategory>('all');
  const [watchedIds, setWatchedIds] = useState<TutorialId[]>(() => loadWatchedIds(store.id));
  const [customUrls, setCustomUrls] = useState<Partial<Record<TutorialId, string>>>(() => loadCustomUrls());
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Modal player state
  const [activeTutorialId, setActiveTutorialId] = useState<TutorialId | null>(null);
  const [playerMode, setPlayerMode] = useState<'embed' | 'storyboard'>('storyboard');
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  // Custom link editor state inside modal
  const [isEditingLink, setIsEditingLink] = useState(false);
  const [draftVideoUrl, setDraftVideoUrl] = useState('');
  const [videoUrlError, setVideoUrlError] = useState<string | null>(null);

  useEffect(() => {
    setWatchedIds(loadWatchedIds(store.id));
  }, [store.id]);

  const allTutorials = useMemo(
    () =>
      buildMerchantTutorials({
        storeName: store.name,
        storeSlug: store.slug,
        whatsappNumber: store.whatsappNumber,
        floozNumber: store.floozNumber,
        mixxNumber: store.mixxNumber,
        maxProducts,
        maxImagesPerProduct,
        planLabel,
        isPilotPaymentsDisabled
      }),
    [
      store.name,
      store.slug,
      store.whatsappNumber,
      store.floozNumber,
      store.mixxNumber,
      maxProducts,
      maxImagesPerProduct,
      planLabel,
      isPilotPaymentsDisabled
    ]
  );

  const visibleTutorials = useMemo(() => {
    if (mode === 'compact') {
      return allTutorials;
    }
    return filterMerchantTutorials(allTutorials, selectedCategory);
  }, [allTutorials, mode, selectedCategory]);

  const activeTutorial: MerchantTutorial | null = useMemo(
    () => (activeTutorialId ? allTutorials.find((t) => t.id === activeTutorialId) ?? null : null),
    [activeTutorialId, allTutorials]
  );

  const activeParsedEmbed = useMemo(() => {
    if (!activeTutorialId) return null;
    const raw = customUrls[activeTutorialId];
    return raw ? parseSafeTutorialVideoUrl(raw) : null;
  }, [activeTutorialId, customUrls]);

  const markAsWatched = useCallback(
    (id: TutorialId) => {
      setWatchedIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        saveWatchedIds(store.id, next);
        return next;
      });
    },
    [store.id]
  );

  const stopNarration = useCallback(() => {
    if (canUseSpeechSynthesis()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech errors
      }
    }
  }, []);

  const openTutorial = useCallback(
    (id: TutorialId, openLinkEditor = false) => {
      stopNarration();
      const existingUrl = customUrls[id] || '';
      const hasEmbed = Boolean(existingUrl && parseSafeTutorialVideoUrl(existingUrl));
      setActiveTutorialId(id);
      setSceneIndex(0);
      setElapsedMs(0);
      setPlayerMode(hasEmbed && !openLinkEditor ? 'embed' : 'storyboard');
      setIsPlaying(!openLinkEditor && !hasEmbed);
      setIsEditingLink(openLinkEditor);
      setDraftVideoUrl(existingUrl);
      setVideoUrlError(null);
      if (hasEmbed && !openLinkEditor) {
        markAsWatched(id);
      }
    },
    [customUrls, markAsWatched, stopNarration]
  );

  useEffect(() => {
    if (!externalOpenRequest) return;
    openTutorial(externalOpenRequest.id, Boolean(externalOpenRequest.openLinkEditor));
    onExternalRequestHandled?.();
  }, [externalOpenRequest, openTutorial, onExternalRequestHandled]);

  const closeTutorial = useCallback(() => {
    stopNarration();
    setActiveTutorialId(null);
    setIsPlaying(false);
    setIsEditingLink(false);
    setVideoUrlError(null);
  }, [stopNarration]);

  // Auto-advance interactive storyboard player
  useEffect(() => {
    if (!activeTutorial || playerMode !== 'storyboard' || !isPlaying) return;
    const currentScene = activeTutorial.scenes[sceneIndex];
    if (!currentScene) return;
    const sceneDurationMs = currentScene.durationSec * 1000;

    const interval = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + 150;
        if (next >= sceneDurationMs) {
          if (sceneIndex + 1 < activeTutorial.scenes.length) {
            setSceneIndex((idx) => idx + 1);
            return 0;
          }
          setIsPlaying(false);
          markAsWatched(activeTutorial.id);
          return sceneDurationMs;
        }
        return next;
      });
    }, 150);

    return () => window.clearInterval(interval);
  }, [activeTutorial, playerMode, isPlaying, sceneIndex, markAsWatched]);

  // Mark watched when arriving on the final scene
  useEffect(() => {
    if (!activeTutorial || playerMode !== 'storyboard') return;
    if (sceneIndex === activeTutorial.scenes.length - 1) {
      markAsWatched(activeTutorial.id);
    }
  }, [activeTutorial, playerMode, sceneIndex, markAsWatched]);

  // Optional French speech synthesis narration (off by default)
  useEffect(() => {
    stopNarration();
    if (!voiceEnabled || !activeTutorial || playerMode !== 'storyboard' || !isPlaying) return;
    if (!canUseSpeechSynthesis()) return;
    const currentScene = activeTutorial.scenes[sceneIndex];
    if (!currentScene) return;

    try {
      const utterance = new SpeechSynthesisUtterance(`${currentScene.title}. ${currentScene.caption}`);
      utterance.lang = 'fr-FR';
      utterance.rate = 0.98;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis failure
    }
    return () => stopNarration();
  }, [voiceEnabled, activeTutorial, playerMode, isPlaying, sceneIndex, stopNarration]);

  // Keyboard shortcuts while player modal is open
  useEffect(() => {
    if (!activeTutorial) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') closeTutorial();
        return;
      }
      if (e.key === 'Escape') {
        closeTutorial();
      } else if (e.key === ' ' && playerMode === 'storyboard') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowRight' && playerMode === 'storyboard') {
        setSceneIndex((idx) => Math.min(activeTutorial.scenes.length - 1, idx + 1));
        setElapsedMs(0);
      } else if (e.key === 'ArrowLeft' && playerMode === 'storyboard') {
        setSceneIndex((idx) => Math.max(0, idx - 1));
        setElapsedMs(0);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeTutorial, playerMode, closeTutorial]);

  const handleSaveCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTutorialId) return;
    const trimmed = draftVideoUrl.trim();
    if (!trimmed) {
      const next = { ...customUrls };
      delete next[activeTutorialId];
      setCustomUrls(next);
      saveCustomUrls(next);
      setPlayerMode('storyboard');
      setIsEditingLink(false);
      setVideoUrlError(null);
      return;
    }

    const parsed = parseSafeTutorialVideoUrl(trimmed);
    if (!parsed) {
      setVideoUrlError(
        'Lien non reconnu. Utilisez une URL HTTPS YouTube, Vimeo ou vidéo MP4/WebM Cloudinary.'
      );
      return;
    }

    const next = { ...customUrls, [activeTutorialId]: trimmed };
    setCustomUrls(next);
    saveCustomUrls(next);
    setPlayerMode('embed');
    setIsPlaying(false);
    setIsEditingLink(false);
    setVideoUrlError(null);
    markAsWatched(activeTutorialId);
  };

  const handleRemoveCustomLink = () => {
    if (!activeTutorialId) return;
    const next = { ...customUrls };
    delete next[activeTutorialId];
    setCustomUrls(next);
    saveCustomUrls(next);
    setDraftVideoUrl('');
    setPlayerMode('storyboard');
    setIsEditingLink(false);
    setVideoUrlError(null);
  };

  const handleTriggerAction = (actionId: TutorialActionId) => {
    closeTutorial();
    onAction(actionId);
  };

  const currentScene = activeTutorial?.scenes[sceneIndex] ?? null;
  const currentSceneDurationMs = currentScene ? currentScene.durationSec * 1000 : 6000;
  const currentSceneRatio = Math.min(1, elapsedMs / currentSceneDurationMs);
  const isFinished =
    Boolean(activeTutorial) &&
    sceneIndex === (activeTutorial?.scenes.length ?? 1) - 1 &&
    elapsedMs >= currentSceneDurationMs &&
    !isPlaying;

  return (
    <>
      {!modalOnly && (
      <section
        aria-labelledby="learn-ministore-title"
        className="bg-white rounded-2xl border border-stone-200 overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-5 border-b border-stone-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs text-stone-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-[#0F5132]">Formation express</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-stone-700 font-semibold">
                  {watchedIds.length} / {allTutorials.length} vus
                </span>
                <span aria-hidden="true">·</span>
                <span>Capsules courtes & liens vidéo</span>
              </p>
              <h2
                id="learn-ministore-title"
                className="text-base sm:text-lg font-bold text-stone-900 mt-1 text-balance"
              >
                Apprendre à utiliser MINISTORE
              </h2>
              <p className="text-xs text-stone-600 mt-0.5 leading-relaxed max-w-2xl">
                Des mini-tutoriels guidés (légers en 3G/4G) pour configurer Flooz & Mixx, maîtriser vos stocks
                et vendre sur WhatsApp. Vous pouvez aussi associer vos propres vidéos YouTube, Vimeo ou MP4.
              </p>
            </div>

            {mode === 'compact' && onOpenLearningHub && (
              <button
                type="button"
                onClick={onOpenLearningHub}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#0F5132] hover:bg-emerald-50 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
              >
                <span>Ouvrir le centre d’aide</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {mode === 'full' && (
            <div
              role="tablist"
              aria-label="Filtrer les tutoriels par thème"
              className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-xl overflow-x-auto max-w-full"
            >
              {TUTORIAL_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                      isActive
                        ? 'bg-[#0F5132] text-white shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Video Tutorial Grid */}
        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleTutorials.map((tuto) => {
            const cover = TUTORIAL_COVERS[tuto.id];
            const isWatched = watchedIds.includes(tuto.id);
            const linkedEmbed = customUrls[tuto.id]
              ? parseSafeTutorialVideoUrl(customUrls[tuto.id]!)
              : null;
            const imgFailed = Boolean(failedImages[tuto.id]);

            return (
              <article key={tuto.id} className="group flex flex-col">
                {/* 16:9 Media Cover Trigger */}
                <button
                  type="button"
                  onClick={() => openTutorial(tuto.id, false)}
                  aria-label={`Lancer le tutoriel : ${tuto.title} (${tuto.durationLabel})`}
                  className="relative w-full aspect-video rounded-xl overflow-hidden bg-stone-900 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] focus-visible:ring-offset-2"
                >
                  {!imgFailed ? (
                    <img
                      src={cover.src}
                      alt={cover.alt}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() => setFailedImages((prev) => ({ ...prev, [tuto.id]: true }))}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#0F5132] via-stone-800 to-stone-950 flex flex-col items-center justify-center p-4 text-center">
                      <Film className="w-8 h-8 text-emerald-200/80 mb-2" />
                      <span className="text-xs font-semibold text-white/90">{tuto.title}</span>
                    </div>
                  )}

                  {/* Measured contrast scrim for legibility */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />

                  {/* Play Affordance */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full bg-white/95 text-[#0F5132] shadow-md flex items-center justify-center transition-transform duration-150 group-hover:scale-105">
                      <Play className="w-5 h-5 fill-current translate-x-0.5" />
                    </span>
                  </div>

                  {/* Quiet bottom metadata over scrim (no static pills) */}
                  <div className="absolute inset-x-0 bottom-0 px-4 py-3 flex items-center justify-between gap-2 text-xs text-white/95">
                    <span className="flex items-center gap-1.5 font-medium truncate">
                      <span>{linkedEmbed ? `Vidéo ${linkedEmbed.providerLabel}` : 'Capsule guidée'}</span>
                      {isWatched && (
                        <>
                          <span className="text-white/50" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                            <Check className="w-3.5 h-3.5" />
                            <span>Vu</span>
                          </span>
                        </>
                      )}
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-white shrink-0">
                      {tuto.durationLabel}
                    </span>
                  </div>
                </button>

                {/* Clean Editorial Caption Below Media */}
                <div className="pt-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs text-stone-500 flex items-center gap-1.5">
                      <span>{tuto.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{tuto.scenes.length} étapes</span>
                    </p>
                    <h3 className="text-sm sm:text-[15px] font-bold text-stone-900 mt-0.5 leading-snug">
                      <button
                        type="button"
                        onClick={() => openTutorial(tuto.id, false)}
                        className="text-left hover:text-[#0F5132] transition-colors cursor-pointer"
                      >
                        {tuto.title}
                      </button>
                    </h3>
                    <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                      {tuto.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => openTutorial(tuto.id, false)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] hover:text-[#0A3822] hover:underline py-1 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{isWatched ? 'Revoir la capsule' : 'Regarder'}</span>
                    </button>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openTutorial(tuto.id, true)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-900 hover:underline py-1 cursor-pointer whitespace-nowrap"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{linkedEmbed ? 'Modifier le lien' : 'Lier une vidéo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAction(tuto.primaryAction.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 hover:text-stone-950 hover:underline py-1 cursor-pointer whitespace-nowrap"
                      >
                        <span>Appliquer</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      )}

      {/* INTERACTIVE VIDEO / WALKTHROUGH PLAYER MODAL */}
      {activeTutorial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-player-title"
        >
          <div
            onClick={closeTutorial}
            className="fixed inset-0 bg-stone-950/75 backdrop-blur-xs"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-3xl bg-white rounded-2xl border border-stone-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            {/* Modal Top Header */}
            <div className="px-5 py-4 border-b border-stone-100 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-xs text-stone-500 flex items-center gap-1.5">
                  <span>{activeTutorial.categoryLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{activeTutorial.durationLabel}</span>
                </p>
                <h3
                  id="tutorial-player-title"
                  className="text-base sm:text-lg font-bold text-stone-900 truncate mt-0.5"
                >
                  {activeTutorial.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeParsedEmbed && (
                  <div className="hidden sm:inline-flex items-center p-0.5 bg-stone-100 rounded-lg text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        stopNarration();
                        setIsPlaying(false);
                        setPlayerMode('embed');
                      }}
                      className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        playerMode === 'embed'
                          ? 'bg-white text-stone-900 shadow-2xs'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Vidéo {activeParsedEmbed.providerLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlayerMode('storyboard')}
                      className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        playerMode === 'storyboard'
                          ? 'bg-white text-stone-900 shadow-2xs'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Guide animé
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsEditingLink((v) => !v);
                    setDraftVideoUrl(customUrls[activeTutorial.id] || '');
                    setVideoUrlError(null);
                  }}
                  aria-label="Associer un lien vidéo externe"
                  className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                  title="Associer une vidéo YouTube, Vimeo ou MP4"
                >
                  <Link2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={closeTutorial}
                  aria-label="Fermer le lecteur"
                  className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Optional Custom Embed URL Form */}
            {isEditingLink && (
              <form
                onSubmit={handleSaveCustomLink}
                className="px-5 py-3.5 bg-[#FCFBF7] border-b border-stone-200 space-y-2.5 shrink-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="tutorial-embed-url-input"
                    className="text-xs font-semibold text-stone-900"
                  >
                    Associer une vidéo intégrée (YouTube, Vimeo ou Cloudinary MP4)
                  </label>
                  {customUrls[activeTutorial.id] && (
                    <button
                      type="button"
                      onClick={handleRemoveCustomLink}
                      className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                    >
                      Retirer le lien
                    </button>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="tutorial-embed-url-input"
                    type="url"
                    value={draftVideoUrl}
                    onChange={(e) => {
                      setDraftVideoUrl(e.target.value);
                      if (videoUrlError) setVideoUrlError(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=... ou https://res.cloudinary.com/.../video.mp4"
                    className="flex-1 min-h-[40px] px-3 py-2 text-xs font-mono bg-white border border-stone-300 rounded-xl text-stone-900 focus:outline-none focus:border-[#0F5132] focus:ring-2 focus:ring-[#0F5132]/15"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Enregistrer
                  </button>
                </div>
                {videoUrlError ? (
                  <p className="text-xs text-rose-700 font-medium">{videoUrlError}</p>
                ) : (
                  <p className="text-[11px] text-stone-500">
                    Enregistré localement sur votre appareil. Seuls les liens HTTPS YouTube, Vimeo et MP4/WebM Cloudinary sont autorisés.
                  </p>
                )}
              </form>
            )}

            {/* Main Viewport (scrollable body on small screens) */}
            <div className="overflow-y-auto flex-1">
              {activeParsedEmbed && (
                <div className="sm:hidden px-5 pt-3 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      stopNarration();
                      setIsPlaying(false);
                      setPlayerMode('embed');
                    }}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      playerMode === 'embed'
                        ? 'bg-[#0F5132] text-white'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    Vidéo {activeParsedEmbed.providerLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerMode('storyboard')}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      playerMode === 'storyboard'
                        ? 'bg-[#0F5132] text-white'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    Guide animé
                  </button>
                </div>
              )}

              {playerMode === 'embed' && activeParsedEmbed ? (
                <div className="bg-black aspect-video w-full">
                  {activeParsedEmbed.kind === 'iframe' ? (
                    <iframe
                      src={activeParsedEmbed.src}
                      title={activeTutorial.title}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      src={activeParsedEmbed.src}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain bg-black"
                    />
                  )}
                </div>
              ) : (
                currentScene && (
                  <div className="bg-stone-950 text-white">
                    {/* Animated 16:9 Stage */}
                    <div className="relative min-h-[300px] sm:aspect-video w-full overflow-hidden flex flex-col justify-between p-5 sm:p-7">
                      {/* Soft dimmed editorial backdrop */}
                      {!failedImages[activeTutorial.id] && (
                        <img
                          src={TUTORIAL_COVERS[activeTutorial.id].src}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover opacity-25 scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-b from-stone-950/75 via-stone-950/65 to-stone-950/95" />

                      {/* Segmented Chapter Progress Bars */}
                      <div className="relative z-10 space-y-2">
                        <div className="flex items-center gap-1.5" role="group" aria-label="Progression des scènes">
                          {activeTutorial.scenes.map((scene, idx) => {
                            const scaleClass =
                              idx < sceneIndex
                                ? 'scale-x-100'
                                : idx > sceneIndex
                                ? 'scale-x-0'
                                : quantizedScaleClass(currentSceneRatio);
                            return (
                              <button
                                key={scene.id}
                                type="button"
                                onClick={() => {
                                  setSceneIndex(idx);
                                  setElapsedMs(0);
                                  setIsPlaying(true);
                                }}
                                aria-label={`Aller à la scène ${idx + 1} : ${scene.title}`}
                                className="flex-1 h-1.5 bg-white/25 rounded-full overflow-hidden cursor-pointer"
                              >
                                <div
                                  className={`h-full w-full bg-emerald-400 origin-left transition-transform duration-150 ${scaleClass}`}
                                />
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-white/75 font-mono tabular-nums">
                          <span>
                            Scène {sceneIndex + 1} / {activeTutorial.scenes.length}
                          </span>
                          <span className="truncate max-w-[70%] text-right">{currentScene.uiPath}</span>
                        </div>
                      </div>

                      {/* Focal Step Display */}
                      <div
                        key={currentScene.id}
                        className="relative z-10 my-4 sm:my-6 max-w-2xl space-y-3"
                      >
                        <h4 className="text-lg sm:text-2xl font-bold text-white tracking-tight text-balance">
                          {sceneIndex + 1}. {currentScene.title}
                        </h4>

                        <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="text-xs text-white/75">{currentScene.highlightLabel}</span>
                          <span className="font-mono text-xs sm:text-sm font-bold text-emerald-300 tabular-nums">
                            {currentScene.highlightValue}
                          </span>
                        </div>

                        <ul className="space-y-1.5 text-xs sm:text-[13px] text-white/90 leading-relaxed">
                          {currentScene.keyPoints.map((pt, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Subtitle / Caption Line */}
                      <div className="relative z-10 pt-3 border-t border-white/15">
                        <p className="text-xs sm:text-[13px] text-stone-100 leading-relaxed">
                          {currentScene.caption}
                        </p>
                      </div>
                    </div>

                    {/* Player Controls Bar */}
                    <div className="px-5 py-3 bg-stone-900 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (isFinished) {
                              setSceneIndex(0);
                              setElapsedMs(0);
                              setIsPlaying(true);
                            } else {
                              setIsPlaying((p) => !p);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-white text-stone-900 hover:bg-stone-100 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          {isFinished ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Rejouer</span>
                            </>
                          ) : isPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Lire</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={sceneIndex === 0}
                          onClick={() => {
                            setSceneIndex((idx) => Math.max(0, idx - 1));
                            setElapsedMs(0);
                          }}
                          aria-label="Scène précédente"
                          className="p-2 text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-35 rounded-lg transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={sceneIndex >= activeTutorial.scenes.length - 1}
                          onClick={() => {
                            setSceneIndex((idx) => Math.min(activeTutorial.scenes.length - 1, idx + 1));
                            setElapsedMs(0);
                          }}
                          aria-label="Scène suivante"
                          className="p-2 text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-35 rounded-lg transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      {canUseSpeechSynthesis() && (
                        <button
                          type="button"
                          onClick={() => setVoiceEnabled((v) => !v)}
                          aria-pressed={voiceEnabled}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                        >
                          {voiceEnabled ? (
                            <>
                              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Voix FR activée</span>
                            </>
                          ) : (
                            <>
                              <VolumeX className="w-3.5 h-3.5" />
                              <span>Activer voix FR</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )
              )}

              {/* Chapter Quick Index */}
              <div className="px-5 py-4 bg-[#FCFBF7] border-t border-stone-100">
                <p className="text-xs font-semibold text-stone-700 mb-2">Chapitres de ce tutoriel</p>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeTutorial.scenes.map((scene, idx) => {
                    const isCurrent = playerMode === 'storyboard' && idx === sceneIndex;
                    return (
                      <li key={scene.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setPlayerMode('storyboard');
                            setSceneIndex(idx);
                            setElapsedMs(0);
                            setIsPlaying(true);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-emerald-50 text-[#0F5132] font-semibold'
                              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                          }`}
                        >
                          <span className="font-mono text-[11px] tabular-nums shrink-0">
                            0{idx + 1}.
                          </span>
                          <span className="truncate">{scene.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            {/* Footer Action Strip */}
            <div className="px-5 py-4 bg-white border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTriggerAction(activeTutorial.primaryAction.id)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{activeTutorial.primaryAction.label}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {activeTutorial.secondaryAction && (
                  <button
                    type="button"
                    onClick={() => handleTriggerAction(activeTutorial.secondaryAction!.id)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 border border-stone-300 hover:bg-stone-50 text-stone-800 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{activeTutorial.secondaryAction.label}</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={closeTutorial}
                className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
