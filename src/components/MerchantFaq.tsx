import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Circle,
  RotateCcw,
  Search,
  ThumbsDown,
  ThumbsUp,
  X
} from 'lucide-react';
import {
  buildMerchantFaqItems,
  computeMerchantReadiness,
  filterMerchantFaqItems,
  MERCHANT_FAQ_CATEGORIES,
  type MerchantFaqActionId,
  type MerchantFaqCategory
} from '../config/merchantFaq';
import type { Product, Store } from '../types';

const FEEDBACK_STORAGE_PREFIX = 'ministore_merchant_faq_feedback_';

type FeedbackValue = 'up' | 'down';

function loadFeedback(storeId: string): Record<string, FeedbackValue> {
  if (typeof localStorage === 'undefined' || !storeId) return {};
  try {
    const raw = localStorage.getItem(`${FEEDBACK_STORAGE_PREFIX}${storeId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, FeedbackValue> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (v === 'up' || v === 'down') clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

function saveFeedback(storeId: string, value: Record<string, FeedbackValue>): void {
  if (typeof localStorage === 'undefined' || !storeId) return;
  try {
    localStorage.setItem(`${FEEDBACK_STORAGE_PREFIX}${storeId}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export interface MerchantFaqProps {
  store: Store;
  storeProducts: Product[];
  publishedProductsCount: number;
  maxProducts: number;
  maxImagesPerProduct: number;
  planLabel: string;
  isPilotPaymentsDisabled: boolean;
  mode?: 'full' | 'compact';
  onAction: (actionId: MerchantFaqActionId) => void;
  onOpenFullFaq?: (initialCategory?: MerchantFaqCategory) => void;
  initialCategory?: MerchantFaqCategory;
  hideReadinessStrip?: boolean;
}

export const MerchantFaq: React.FC<MerchantFaqProps> = ({
  store,
  storeProducts,
  publishedProductsCount,
  maxProducts,
  maxImagesPerProduct,
  planLabel,
  isPilotPaymentsDisabled,
  mode = 'full',
  onAction,
  onOpenFullFaq,
  initialCategory = 'all',
  hideReadinessStrip = false
}) => {
  const [selectedCategory, setSelectedCategory] = useState<MerchantFaqCategory>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(() =>
    mode === 'compact' ? ['store-identity'] : ['store-identity']
  );
  const [feedback, setFeedback] = useState<Record<string, FeedbackValue>>(() => loadFeedback(store.id));

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setFeedback(loadFeedback(store.id));
  }, [store.id]);

  const allItems = useMemo(
    () =>
      buildMerchantFaqItems({
        storeSlug: store.slug,
        whatsappNumber: store.whatsappNumber,
        publishedProductsCount,
        maxProducts,
        maxImagesPerProduct,
        planLabel,
        isPilotPaymentsDisabled
      }),
    [
      store.slug,
      store.whatsappNumber,
      publishedProductsCount,
      maxProducts,
      maxImagesPerProduct,
      planLabel,
      isPilotPaymentsDisabled
    ]
  );

  const readinessSteps = useMemo(
    () => computeMerchantReadiness(store, storeProducts),
    [store, storeProducts]
  );
  const completedStepsCount = readinessSteps.filter((s) => s.completed).length;

  const categoryCounts = useMemo(() => {
    const counts: Record<MerchantFaqCategory, number> = {
      all: allItems.length,
      boutique: 0,
      stock: 0,
      whatsapp: 0
    };
    for (const item of allItems) {
      counts[item.category] += 1;
    }
    return counts;
  }, [allItems]);

  const visibleItems = useMemo(() => {
    if (mode === 'compact') {
      return allItems.filter((item) => item.featured);
    }
    return filterMerchantFaqItems(allItems, selectedCategory, searchQuery);
  }, [allItems, mode, selectedCategory, searchQuery]);

  const allVisibleOpen =
    visibleItems.length > 0 && visibleItems.every((item) => openIds.includes(item.id));

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllVisible = () => {
    if (allVisibleOpen) {
      const visibleSet = new Set(visibleItems.map((i) => i.id));
      setOpenIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setOpenIds((prev) => Array.from(new Set([...prev, ...visibleItems.map((i) => i.id)])));
    }
  };

  const handleFeedback = (itemId: string, value: FeedbackValue) => {
    setFeedback((prev) => {
      const next = { ...prev };
      if (next[itemId] === value) {
        delete next[itemId];
      } else {
        next[itemId] = value;
      }
      saveFeedback(store.id, next);
      return next;
    });
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
  };

  if (mode === 'compact') {
    return (
      <section
        aria-labelledby="merchant-faq-compact-title"
        className="bg-white rounded-2xl border border-stone-200 overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#0F5132]">
              {hideReadinessStrip ? (
                <span>Aide & FAQ commerçant</span>
              ) : (
                <>
                  Guide de démarrage · <span className="tabular-nums">{completedStepsCount} / {readinessSteps.length}</span> étapes prêtes
                </>
              )}
            </p>
            <h3
              id="merchant-faq-compact-title"
              className="text-base sm:text-lg font-bold text-stone-900 mt-0.5 text-balance"
            >
              Questions essentielles pour lancer votre boutique
            </h3>
          </div>
          {onOpenFullFaq && (
            <button
              type="button"
              onClick={() => onOpenFullFaq('all')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#0F5132] hover:bg-emerald-50 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
            >
              <span>Voir les {allItems.length} réponses</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Readiness strip (hairline separated, no nested cards) */}
        {!hideReadinessStrip && (
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-stone-100 bg-[#FCFBF7]/70 border-b border-stone-100">
            {readinessSteps.map((step, index) => (
              <div key={step.id} className="px-5 sm:px-6 py-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-stone-900">
                    {step.completed ? (
                      <Check className="w-4 h-4 text-[#0F5132] shrink-0" aria-label="Terminé" />
                    ) : (
                      <span className="text-[11px] font-mono tabular-nums text-stone-400 shrink-0">
                        0{index + 1}.
                      </span>
                    )}
                    <span className="truncate">{step.title}</span>
                  </div>
                  <p className="text-xs text-stone-500 mt-1 leading-relaxed">{step.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onAction(step.actionId)}
                  className="text-xs font-semibold text-[#0F5132] hover:text-[#0A3822] hover:underline whitespace-nowrap shrink-0 pt-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] rounded"
                >
                  {step.actionLabel}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Top 3 interactive FAQ questions */}
        <div className="divide-y divide-stone-100">
          {visibleItems.map((item) => {
            const isOpen = openIds.includes(item.id);
            const panelId = `compact-faq-panel-${item.id}`;
            const buttonId = `compact-faq-btn-${item.id}`;
            return (
              <div key={item.id}>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(item.id)}
                  className="w-full min-h-[52px] px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FCFBF7] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F5132]"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] text-stone-500 flex items-center gap-1.5">
                      <span>{item.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.steps.length} étapes</span>
                    </div>
                    <p className="text-sm font-semibold text-stone-900 mt-0.5">{item.question}</p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-stone-500 shrink-0 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[#0F5132]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="px-5 sm:px-6 pb-5 pt-1 space-y-3"
                  >
                    <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed max-w-3xl">
                      {item.summary}
                    </p>
                    <ol className="space-y-1.5 text-xs sm:text-[13px] text-stone-700 leading-relaxed max-w-3xl">
                      {item.steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="font-mono text-[11px] font-semibold text-[#0F5132] tabular-nums pt-0.5 shrink-0">
                            {i + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onAction(item.primaryAction.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                      >
                        <span>{item.primaryAction.label}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      {onOpenFullFaq && (
                        <button
                          type="button"
                          onClick={() => onOpenFullFaq(item.category)}
                          className="text-xs font-medium text-stone-600 hover:text-stone-900 hover:underline px-1 py-2 whitespace-nowrap cursor-pointer"
                        >
                          Plus sur « {item.categoryLabel} »
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Rail: Real-time Store Readiness Checklist */}
      <aside className="lg:col-span-4 bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <div className="px-5 sm:px-6 py-5 border-b border-stone-100">
          <p className="text-xs text-stone-500">
            État de votre boutique ·{' '}
            <span className="font-mono font-semibold text-[#0F5132] tabular-nums">
              {completedStepsCount} / {readinessSteps.length}
            </span>
          </p>
          <h2 className="text-base font-bold text-stone-900 mt-1 text-balance">
            Vérification rapide avant de vendre
          </h2>
          <p className="text-xs text-stone-600 mt-1 leading-relaxed">
            Basé sur les données actuelles de <span className="font-semibold text-stone-800">{store.name}</span>.
          </p>
          {/* Minimal 4px linear progress bar */}
          <div
            className="mt-4 h-1.5 w-full bg-stone-100 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={completedStepsCount}
            aria-valuemin={0}
            aria-valuemax={readinessSteps.length}
            aria-label="Progression de la configuration de la boutique"
          >
            <div
              className={`h-full w-full bg-[#0F5132] transition-transform duration-200 origin-left ${
                completedStepsCount === 0
                  ? 'scale-x-0'
                  : completedStepsCount === 1
                  ? 'scale-x-33'
                  : completedStepsCount === 2
                  ? 'scale-x-67'
                  : 'scale-x-100'
              }`}
            />
          </div>
        </div>

        <ul className="divide-y divide-stone-100">
          {readinessSteps.map((step) => (
            <li key={step.id} className="px-5 sm:px-6 py-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                {step.completed ? (
                  <Check
                    className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5"
                    aria-label="Étape complétée"
                  />
                ) : (
                  <Circle
                    className="w-4 h-4 text-stone-300 shrink-0 mt-0.5"
                    aria-label="Étape à compléter"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-900">
                    {step.title}
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5 leading-relaxed break-words">
                    {step.detail}
                  </p>
                  <p className="text-[11px] text-stone-400 mt-1">
                    {step.completed ? 'Prêt' : 'À configurer'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAction(step.actionId)}
                className="text-xs font-semibold text-[#0F5132] hover:text-[#0A3822] hover:underline whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] rounded"
              >
                {step.actionLabel}
              </button>
            </li>
          ))}
        </ul>

        <div className="px-5 sm:px-6 py-4 bg-[#FCFBF7] border-t border-stone-100 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAction('copy_store_link')}
            className="flex-1 min-h-[40px] px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900"
          >
            Copier mon lien
          </button>
          <button
            type="button"
            onClick={() => onAction('open_qr_modal')}
            className="flex-1 min-h-[40px] px-3.5 py-2 border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
          >
            QR Code PNG
          </button>
        </div>
      </aside>

      {/* Right Main Column: Searchable Interactive FAQ */}
      <section
        aria-labelledby="merchant-faq-title"
        className="lg:col-span-8 bg-white rounded-2xl border border-stone-200 overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-5 border-b border-stone-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2
                id="merchant-faq-title"
                className="text-lg sm:text-xl font-bold text-stone-900 text-balance"
              >
                Centre d’aide & FAQ commerçant
              </h2>
              <p className="text-xs sm:text-[13px] text-stone-600 mt-1">
                Tout pour paramétrer votre vitrine, gérer vos stocks automatiquement et vendre sur WhatsApp.
              </p>
            </div>
            <p className="text-xs text-stone-500 tabular-nums whitespace-nowrap shrink-0">
              {visibleItems.length} réponse{visibleItems.length > 1 ? 's' : ''}
            </p>
          </div>

          {/* Search input */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un sujet (ex. WhatsApp, stock, livraison, logo, Flooz, brouillon...)"
              aria-label="Rechercher dans la FAQ commerçant"
              className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-xs sm:text-sm bg-[#FCFBF7] border border-stone-200 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-[#0F5132] focus:ring-2 focus:ring-[#0F5132]/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Effacer la recherche"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Segmented interactive category filter + expand/collapse toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filtrer les questions par thème"
              className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-xl overflow-x-auto max-w-full"
            >
              {MERCHANT_FAQ_CATEGORIES.map((cat) => {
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
                    {cat.label}{' '}
                    <span className={`tabular-nums ${isActive ? 'text-emerald-100' : 'text-stone-400'}`}>
                      ({categoryCounts[cat.id]})
                    </span>
                  </button>
                );
              })}
            </div>

            {visibleItems.length > 0 && (
              <button
                type="button"
                onClick={toggleAllVisible}
                className="text-xs font-semibold text-stone-600 hover:text-stone-900 hover:underline self-start sm:self-auto whitespace-nowrap shrink-0 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] rounded"
              >
                {allVisibleOpen ? 'Tout fermer' : 'Tout ouvrir'}
              </button>
            )}
          </div>
        </div>

        {/* Accordion List or Empty State */}
        {visibleItems.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-stone-900">
              Aucune réponse ne correspond à « {searchQuery.trim()} »
            </p>
            <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
              Essayez un mot-clé plus simple comme <span className="text-stone-700 font-medium">WhatsApp</span>,{' '}
              <span className="text-stone-700 font-medium">stock</span>,{' '}
              <span className="text-stone-700 font-medium">livraison</span> ou{' '}
              <span className="text-stone-700 font-medium">logo</span>.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Réinitialiser les filtres</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {visibleItems.map((item) => {
              const isOpen = openIds.includes(item.id);
              const panelId = `full-faq-panel-${item.id}`;
              const buttonId = `full-faq-btn-${item.id}`;
              const vote = feedback[item.id];

              return (
                <div key={item.id}>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(item.id)}
                    className="w-full min-h-[56px] px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FCFBF7] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F5132]"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] text-stone-500 flex items-center gap-1.5">
                        <span>{item.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.steps.length} étapes</span>
                      </div>
                      <h3 className="text-sm font-semibold text-stone-900 mt-0.5 leading-snug">
                        {item.question}
                      </h3>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-stone-500 shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-[#0F5132]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="px-5 sm:px-6 pb-6 pt-1 space-y-4"
                    >
                      <p className="text-[13px] text-stone-600 leading-relaxed max-w-[68ch]">
                        {item.summary}
                      </p>

                      <ol className="space-y-2 text-[13px] text-stone-800 leading-relaxed max-w-[68ch]">
                        {item.steps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <span className="font-mono text-xs font-semibold text-[#0F5132] tabular-nums pt-0.5 shrink-0">
                              {i + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>

                      {item.tip && (
                        <p className="text-xs text-stone-700 bg-[#FDF4DE]/75 px-4 py-3 rounded-xl leading-relaxed max-w-[68ch]">
                          <span className="font-semibold text-stone-900">Conseil : </span>
                          {item.tip}
                        </p>
                      )}

                      <div className="pt-2 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAction(item.primaryAction.id)}
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                          >
                            <span>{item.primaryAction.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          {item.secondaryAction && (
                            <button
                              type="button"
                              onClick={() => onAction(item.secondaryAction!.id)}
                              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 border border-stone-300 hover:bg-stone-50 text-stone-800 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
                            >
                              <span>{item.secondaryAction.label}</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-stone-500">
                          <span>{vote ? 'Merci pour votre retour' : 'Réponse utile ?'}</span>
                          <button
                            type="button"
                            onClick={() => handleFeedback(item.id, 'up')}
                            aria-pressed={vote === 'up'}
                            aria-label="Oui, cette réponse est utile"
                            className={`p-2 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                              vote === 'up'
                                ? 'bg-emerald-50 text-[#0F5132]'
                                : 'text-stone-400 hover:text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFeedback(item.id, 'down')}
                            aria-pressed={vote === 'down'}
                            aria-label="Non, cette réponse n’est pas suffisante"
                            className={`p-2 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                              vote === 'down'
                                ? 'bg-amber-50 text-amber-800'
                                : 'text-stone-400 hover:text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
