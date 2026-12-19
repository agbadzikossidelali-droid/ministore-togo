import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  HelpCircle,
  Link2,
  Play,
  PlayCircle,
  QrCode
} from 'lucide-react';
import type { TutorialId } from '../config/merchantTutorials';
import {
  computeQuickStartSummary,
  type QuickStartActionId
} from '../config/quickStartSteps';
import type { Product, Store } from '../types';

const COLLAPSE_STORAGE_PREFIX = 'ministore_quickstart_collapsed_';
const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const QUICK_VIDEO_SHORTCUTS: Array<{ id: TutorialId; label: string; duration: string }> = [
  { id: 'flooz-payments', label: 'Flooz & Mixx', duration: '1 min 30' },
  { id: 'stock-management', label: 'Stocks & variantes', duration: '1 min 45' },
  { id: 'whatsapp-delivery', label: 'WhatsApp & livraison', duration: '1 min 15' }
];

function readCollapsedState(storeId: string | undefined): boolean {
  if (!storeId || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(`${COLLAPSE_STORAGE_PREFIX}${storeId}`) === '1';
  } catch {
    return false;
  }
}

function writeCollapsedState(storeId: string | undefined, collapsed: boolean): void {
  if (!storeId || typeof localStorage === 'undefined') return;
  try {
    if (collapsed) {
      localStorage.setItem(`${COLLAPSE_STORAGE_PREFIX}${storeId}`, '1');
    } else {
      localStorage.removeItem(`${COLLAPSE_STORAGE_PREFIX}${storeId}`);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface QuickStartGuideProps {
  store: Store | null;
  storeProducts: Product[];
  ordersCount?: number;
  hasSharedStore?: boolean;
  onToggleSharedStore?: (shared: boolean) => void;
  onAction: (actionId: QuickStartActionId) => void;
  onOpenTutorial?: (tutorialId: TutorialId, openLinkEditor?: boolean) => void;
  variant?: 'dashboard' | 'onboarding';
}

export const QuickStartGuide: React.FC<QuickStartGuideProps> = ({
  store,
  storeProducts,
  ordersCount = 0,
  hasSharedStore = false,
  onToggleSharedStore,
  onAction,
  onOpenTutorial,
  variant = 'dashboard'
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() =>
    variant === 'onboarding' ? false : readCollapsedState(store?.id)
  );

  useEffect(() => {
    if (variant === 'onboarding') {
      setIsCollapsed(false);
      return;
    }
    setIsCollapsed(readCollapsedState(store?.id));
  }, [store?.id, variant]);

  const summary = useMemo(
    () =>
      computeQuickStartSummary({
        store,
        products: storeProducts,
        ordersCount,
        hasSharedStore
      }),
    [store, storeProducts, ordersCount, hasSharedStore]
  );

  const remainingMinutes = useMemo(
    () =>
      summary.steps
        .filter((s) => !s.completed)
        .reduce((acc, s) => acc + s.estimatedMinutes, 0),
    [summary.steps]
  );

  const progressRatio =
    summary.totalCount > 0
      ? Math.max(0, Math.min(1, summary.completedCount / summary.totalCount))
      : 0;

  const handleToggleCollapse = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    writeCollapsedState(store?.id, next);
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        {variant === 'dashboard' && isCollapsed ? (
          <motion.section
            key="quickstart-collapsed"
            aria-label="Guide de démarrage rapide réduit"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: SMOOTH_EASE }}
            className="bg-white rounded-2xl border border-stone-200 px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs min-w-0">
              <span className="font-bold text-stone-900">Guide de démarrage rapide</span>
              <span className="text-stone-300" aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#0F5132] tabular-nums">
                {summary.completedCount} / {summary.totalCount} étapes ({summary.percent}%)
              </span>
              {summary.allCompleted ? (
                <>
                  <span className="text-stone-300" aria-hidden="true">·</span>
                  <span className="text-stone-600">Boutique prête à vendre</span>
                </>
              ) : (
                <>
                  <span className="text-stone-300 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="text-stone-500 hidden sm:inline tabular-nums">
                    ~{remainingMinutes} min restantes
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenTutorial && (
                <button
                  type="button"
                  onClick={() => onOpenTutorial(summary.recommendedTutorialId, false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-stone-600 hover:text-[#0F5132] hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                >
                  <PlayCircle className="w-3.5 h-3.5 text-[#0F5132]" />
                  <span>Tutoriel vidéo</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleCollapse}
                aria-expanded={false}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#0F5132] hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
              >
                <span>Afficher la checklist</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.section>
        ) : (
          <motion.section
            key="quickstart-expanded"
            aria-labelledby="quickstart-guide-title"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: SMOOTH_EASE }}
            className="bg-white rounded-2xl border border-stone-200 overflow-hidden"
          >
            {/* Header & Progress Bar */}
            <div className="px-5 sm:px-6 py-5 border-b border-stone-100 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
                    <span className="font-semibold text-[#0F5132]">
                      Guide de démarrage rapide
                    </span>
                    <span aria-hidden="true">·</span>
                    <motion.span
                      key={`count-${summary.completedCount}`}
                      initial={{ opacity: 0.4, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                      className="font-mono tabular-nums text-stone-700 font-semibold inline-block"
                    >
                      {summary.completedCount} / {summary.totalCount} étapes
                    </motion.span>
                    <span aria-hidden="true">·</span>
                    <motion.span
                      key={`pct-${summary.percent}`}
                      initial={{ opacity: 0.4, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                      className="font-mono tabular-nums text-stone-500 inline-block"
                    >
                      {summary.percent}%
                    </motion.span>
                    {!summary.allCompleted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">~{remainingMinutes} min restantes</span>
                      </>
                    )}
                  </div>
                  <h2
                    id="quickstart-guide-title"
                    className="text-base sm:text-lg font-bold text-stone-900 mt-1 text-balance"
                  >
                    {summary.allCompleted
                      ? 'Votre boutique est prête à recevoir des commandes'
                      : variant === 'onboarding'
                      ? 'Cinq étapes simples pour ouvrir votre vitrine'
                      : 'Terminez la configuration de votre boutique'}
                  </h2>
                  <p className="text-xs text-stone-600 mt-0.5 leading-relaxed max-w-2xl">
                    {summary.allCompleted
                      ? 'Toutes les étapes essentielles sont complétées. Continuez à partager votre lien en Statut WhatsApp pour attirer vos prochains acheteurs.'
                      : 'Votre progression se met à jour automatiquement à mesure que vous configurez votre boutique et publiez vos articles.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start">
                  {onOpenTutorial && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => onOpenTutorial(summary.recommendedTutorialId, false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#0F5132] bg-emerald-50 hover:bg-emerald-100/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Tutoriel vidéo</span>
                    </motion.button>
                  )}
                  {variant === 'dashboard' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onAction('open_faq')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Aide & FAQ</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleCollapse}
                        aria-expanded={true}
                        className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-medium text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                      >
                        <span>{summary.allCompleted ? 'Masquer' : 'Réduire'}</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Compositor-animated linear progress bar */}
              <div
                className="relative h-2 w-full bg-stone-100 rounded-full overflow-hidden"
                role="progressbar"
                aria-valuenow={summary.completedCount}
                aria-valuemin={0}
                aria-valuemax={summary.totalCount}
                aria-label={`Progression du démarrage rapide : ${summary.completedCount} sur ${summary.totalCount} étapes complétées`}
              >
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: progressRatio }}
                  transition={{ duration: 0.55, delay: 0.08, ease: SMOOTH_EASE }}
                  className={`h-full w-full rounded-full origin-left ${
                    summary.allCompleted
                      ? 'bg-gradient-to-r from-[#0F5132] via-[#157347] to-[#EAB308]'
                      : 'bg-[#0F5132]'
                  }`}
                />
              </div>
            </div>

            {/* Staggered Checklist Rows */}
            <ol className="divide-y divide-stone-100">
              {summary.steps.map((step, index) => {
                const isNext = step.id === summary.nextStepId;
                return (
                  <motion.li
                    key={step.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: step.locked ? 0.65 : 1, y: 0 }}
                    transition={{
                      duration: 0.32,
                      delay: 0.06 + index * 0.055,
                      ease: SMOOTH_EASE
                    }}
                    className={`px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-colors duration-200 ${
                      isNext ? 'bg-[#FCFBF7]' : 'bg-white hover:bg-stone-50/50'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {/* Check indicator with crisp spring pop on state change */}
                      {step.canToggleManually && onToggleSharedStore ? (
                        <motion.button
                          type="button"
                          role="checkbox"
                          aria-checked={step.completed}
                          aria-label={
                            step.completed
                              ? 'Marquer le partage comme non effectué'
                              : 'Marquer la boutique comme partagée'
                          }
                          whileTap={{ scale: 0.88 }}
                          onClick={() => onToggleSharedStore(!step.completed)}
                          className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                            step.completed
                              ? 'bg-[#0F5132] text-white'
                              : 'border-2 border-stone-300 hover:border-[#0F5132] text-transparent bg-white'
                          }`}
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            {step.completed ? (
                              <motion.span
                                key="checked"
                                initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
                                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                                exit={{ scale: 0.4, opacity: 0 }}
                                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                                className="flex items-center justify-center"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </motion.span>
                            ) : (
                              <motion.span
                                key="unchecked"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="w-2 h-2 rounded-full"
                              />
                            )}
                          </AnimatePresence>
                        </motion.button>
                      ) : (
                        <AnimatePresence mode="wait" initial={false}>
                          {step.completed ? (
                            <motion.span
                              key="done"
                              initial={{ scale: 0.55, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.55, opacity: 0 }}
                              transition={{ type: 'spring', stiffness: 440, damping: 22 }}
                              className="mt-0.5 w-6 h-6 rounded-full bg-[#0F5132] text-white flex items-center justify-center shrink-0"
                              aria-label="Étape terminée"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </motion.span>
                          ) : isNext ? (
                            <motion.span
                              key="next"
                              initial={{ scale: 0.85, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.85, opacity: 0 }}
                              transition={{ duration: 0.2, ease: SMOOTH_EASE }}
                              className="mt-0.5 w-6 h-6 rounded-full border-2 border-[#0F5132] bg-emerald-50/70 text-[#0F5132] font-mono text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0"
                              aria-label={`Étape ${step.order} recommandée`}
                            >
                              {step.order}
                            </motion.span>
                          ) : (
                            <motion.span
                              key="pending"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="mt-0.5 w-6 h-6 rounded-full border border-stone-300 text-stone-400 font-mono text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0"
                              aria-label={`Étape ${step.order} à faire`}
                            >
                              {step.locked ? <Circle className="w-2.5 h-2.5" /> : step.order}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3
                            className={`text-sm font-semibold transition-colors ${
                              step.completed
                                ? 'text-stone-600 line-through decoration-stone-300'
                                : 'text-stone-900'
                            }`}
                          >
                            {step.title}
                          </h3>
                          <span className="text-xs text-stone-400 tabular-nums">
                            {step.completed
                              ? 'Terminé'
                              : isNext
                              ? `Prochaine étape · ~${step.estimatedMinutes} min`
                              : `~${step.estimatedMinutes} min`}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 mt-0.5 leading-relaxed max-w-2xl">
                          {step.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1">
                          <p
                            className={`text-[11px] ${
                              step.completed ? 'text-[#0F5132] font-medium' : 'text-stone-500'
                            }`}
                          >
                            {step.statusDetail}
                          </p>
                          {onOpenTutorial && (
                            <>
                              <span className="text-stone-300 text-[11px]" aria-hidden="true">
                                ·
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenTutorial(step.tutorialId, false)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5132] hover:text-[#0A3822] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] rounded"
                              >
                                <Play className="w-2.5 h-2.5 fill-current" />
                                <span>Voir le tuto ({step.tutorialDuration})</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Controls */}
                    {!step.locked && (
                      <div className="flex items-center gap-2 shrink-0 pl-9 sm:pl-0">
                        {step.secondaryActionId && step.secondaryActionLabel && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => onAction(step.secondaryActionId!)}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#0F5132]" />
                            <span>{step.secondaryActionLabel}</span>
                          </motion.button>
                        )}

                        {isNext ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onAction(step.actionId)}
                            className="group inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                          >
                            <span>{step.actionLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                          </motion.button>
                        ) : step.completed ? (
                          <button
                            type="button"
                            onClick={() => onAction(step.actionId)}
                            className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                          >
                            {step.actionLabel}
                          </button>
                        ) : (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onAction(step.actionId)}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                          >
                            <span>{step.actionLabel}</span>
                          </motion.button>
                        )}
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </ol>

            {/* Compact Video Tutorials Footer Strip */}
            {onOpenTutorial && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.34, ease: SMOOTH_EASE }}
                className="px-5 sm:px-6 py-3.5 bg-[#FCFBF7] border-t border-stone-100 flex flex-col md:flex-row md:items-center justify-between gap-2.5"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                  <span className="font-semibold text-stone-700 inline-flex items-center gap-1.5">
                    <PlayCircle className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span>Tutoriels vidéo express :</span>
                  </span>
                  {QUICK_VIDEO_SHORTCUTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenTutorial(item.id, false)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5132] hover:text-[#0A3822] hover:underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] rounded"
                    >
                      <span>{item.label}</span>
                      <span className="text-stone-400 font-mono text-[10px] tabular-nums">
                        ({item.duration})
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenTutorial(summary.recommendedTutorialId, true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 hover:underline self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] rounded"
                >
                  <Link2 className="w-3.5 h-3.5 text-stone-400" />
                  <span>Ajouter un lien vidéo</span>
                </button>
              </motion.div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};
