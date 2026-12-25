import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CreditCard,
  HelpCircle,
  Store as StoreIcon
} from 'lucide-react';
import { PWAInstallButton } from '../PWAInstallButton';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';

interface MerchantHomeSectionProps {
  onBackToMarket: () => void;
  onGoToPricing: () => void;
}

export const MerchantHomeSection: React.FC<MerchantHomeSectionProps> = ({
  onBackToMarket,
  onGoToPricing
}) => {
  const { isMerchant, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const { navigateTo, isPilotPaymentsDisabled } = useStore();

  const [showFaq, setShowFaq] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const faqItems = t.home.faqItems(isPilotPaymentsDisabled);

  const handleOpenMerchantFlow = () => {
    if (isMerchant) {
      navigateTo({ type: 'merchant_dashboard' });
    } else {
      openAuthModal('register', 'merchant');
    }
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Executive Merchant Header */}
      <section className="border-b border-stone-200/80 bg-[#0B291B] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="mb-5">
            <button
              type="button"
              onClick={onBackToMarket}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{t.home.backToMarketplace}</span>
            </button>
          </div>

          <div className="max-w-3xl space-y-4">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.12] text-balance">
              {t.home.heroTitleBefore}
              <span className="text-[#EAB308]">{t.home.heroTitleHighlight}</span>
            </h1>

            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed max-w-2xl">
              {t.home.heroSubtitleBefore}
              <strong className="text-white">{t.home.heroSubtitleStrong}</strong>
              {t.home.heroSubtitleAfter}
            </p>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={handleOpenMerchantFlow}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#EAB308] hover:bg-yellow-400 text-stone-950 font-bold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <StoreIcon className="w-4 h-4 shrink-0" />
                <span>{t.home.heroPrimaryCta}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={onGoToPricing}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>{t.home.viewPricingBtn}</span>
              </button>

              <PWAInstallButton variant="card" className="w-full sm:w-auto min-h-[44px]" />
            </div>
          </div>

          {/* Unboxed 4-Column Guarantees Row */}
          <div className="mt-9 pt-6 border-t border-white/15 grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-xl sm:text-2xl font-extrabold font-mono text-white tabular-nums">
                {t.home.guaranteeFreeTitle}
              </p>
              <p className="text-xs text-emerald-100/80 mt-0.5">{t.home.guaranteeFreeDesc}</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold font-mono text-white tabular-nums">
                {t.home.guaranteeCommTitle}
              </p>
              <p className="text-xs text-emerald-100/80 mt-0.5">{t.home.guaranteeCommDesc}</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold text-[#FDE047]">
                {t.home.guaranteePayTitle}
              </p>
              <p className="text-xs text-emerald-100/80 mt-0.5">{t.home.guaranteePayDesc}</p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold text-white">
                {t.home.guaranteePilotTitle}
              </p>
              <p className="text-xs text-emerald-100/80 mt-0.5">{t.home.guaranteePilotDesc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — Hairline Steps + Advantages */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight text-balance">
            {t.home.workflowTitle}
          </h2>
          <p className="text-xs sm:text-sm text-stone-600">{t.home.workflowSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {t.home.workflowSteps.map((item) => (
            <div key={item.step} className="pt-4 border-t border-stone-300 space-y-2">
              <p className="font-mono text-xs font-semibold text-[#0F5132] tabular-nums">
                {item.step}.
              </p>
              <h3 className="text-base font-bold text-stone-900">{item.title}</h3>
              <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="pt-8 border-t border-stone-200 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-stone-900">{t.home.whyCards[0].title}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              {t.home.whyCards[0].descBefore}
              {t.home.whyCards[0].descStrong && <strong>{t.home.whyCards[0].descStrong}</strong>}
              {t.home.whyCards[0].descAfter}
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-stone-900">{t.home.whyCards[1].title}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">{t.home.whyCards[1].descBefore}</p>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-stone-900">{t.home.whyCards[2].title}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">{t.home.whyCards[2].descBefore}</p>
          </div>
        </div>

        {/* Dedicated CTA to Pricing + Toggleable FAQ */}
        <div className="pt-6 border-t border-stone-200 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onGoToPricing}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>{t.home.viewPricingBtn}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setShowFaq((prev) => !prev)}
              aria-expanded={showFaq}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-white hover:bg-stone-50 border border-stone-300 rounded-xl text-xs font-semibold text-stone-800 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-[#0F5132] shrink-0" />
              <span>{showFaq ? t.home.faqToggleHide : t.home.faqToggleShow}</span>
              <ChevronDown
                className={`w-4 h-4 text-stone-500 transition-transform ${
                  showFaq ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {showFaq && (
            <div className="max-w-3xl divide-y divide-stone-200 border-y border-stone-200">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full min-h-[52px] py-3.5 text-left flex items-center justify-between gap-4 hover:text-[#0F5132] transition-colors cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span className="text-xs sm:text-sm font-semibold text-stone-900">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-stone-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-[#0F5132]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-xs sm:text-[13px] text-stone-600 leading-relaxed pr-8">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
