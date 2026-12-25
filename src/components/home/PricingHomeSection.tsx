import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  HelpCircle,
  Store as StoreIcon
} from 'lucide-react';
import { MINISTORE_PAYMENT_CONFIG } from '../../config/paymentConfig';
import { getPlanAmountXOF } from '../../config/pricingPlans';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { formatXOF } from '../../lib/togoData';

interface PricingHomeSectionProps {
  onBackToMarket: () => void;
  onGoToSell: () => void;
}

export const PricingHomeSection: React.FC<PricingHomeSectionProps> = ({
  onBackToMarket,
  onGoToSell
}) => {
  const { isMerchant, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const { navigateTo, isPilotPaymentsDisabled } = useStore();

  const [pricingCycle, setPricingCycle] = useState<'monthly' | 'yearly'>('monthly');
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-16 space-y-10">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToMarket}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-700 hover:text-[#0F5132] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>{t.home.backToMarketplace}</span>
        </button>

        <button
          type="button"
          onClick={onGoToSell}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] hover:underline cursor-pointer"
        >
          <StoreIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{t.nav.sell}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>

      {/* Header + Billing Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-4xl font-extrabold text-stone-900 tracking-tight text-balance">
            {t.home.pricingTitle}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {t.home.pricingSubtitle}
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-stone-200/80 rounded-xl text-xs font-semibold self-start">
          <button
            type="button"
            onClick={() => setPricingCycle('monthly')}
            className={`min-h-[36px] px-4 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              pricingCycle === 'monthly'
                ? 'bg-white text-stone-900 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {t.home.monthly}
          </button>
          <button
            type="button"
            onClick={() => setPricingCycle('yearly')}
            className={`min-h-[36px] px-4 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              pricingCycle === 'yearly'
                ? 'bg-white text-stone-900 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <span>{t.home.yearly}</span>
            <span className="text-[11px] font-medium text-[#0F5132]">
              · {t.home.twoMonthsFree}
            </span>
          </button>
        </div>
      </div>

      {/* 3 Pricing Plans */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {/* Free */}
        <div className="p-6 rounded-2xl bg-white border border-stone-200 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-stone-900">{t.home.plans.free.name}</h2>
            <p className="text-xs text-stone-500 mt-0.5 mb-5">{t.home.plans.free.tagline}</p>
            <div className="mb-6 pb-5 border-b border-stone-100">
              <span className="text-3xl font-extrabold font-mono text-stone-900 tabular-nums">
                0 FCFA
              </span>
              <span className="text-xs text-stone-500"> / {t.home.perMonth}</span>
            </div>
            <ul className="space-y-2.5 text-xs text-stone-600 mb-6">
              {t.home.plans.free.features.map((feat, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={handleOpenMerchantFlow}
            className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl border border-stone-300 text-stone-800 hover:bg-stone-50 transition-colors cursor-pointer"
          >
            {t.home.startFree}
          </button>
        </div>

        {/* Starter */}
        <div className="p-6 rounded-2xl bg-white border-2 border-[#0F5132] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-stone-900">{t.home.plans.starter.name}</h2>
              {t.home.plans.starter.badgeText && (
                <span className="text-[11px] font-semibold text-[#0F5132] whitespace-nowrap">
                  {t.home.plans.starter.badgeText}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 mt-0.5 mb-5">{t.home.plans.starter.tagline}</p>
            <div className="mb-6 pb-5 border-b border-stone-100">
              <span className="text-3xl font-extrabold font-mono text-[#0F5132] tabular-nums">
                {formatXOF(getPlanAmountXOF('starter', pricingCycle))}
              </span>
              <span className="text-xs text-stone-500">
                {' '}
                / {pricingCycle === 'monthly' ? t.home.perMonth : t.home.perYear}
              </span>
            </div>
            <ul className="space-y-2.5 text-xs text-stone-700 mb-6">
              {t.home.plans.starter.features.map((feat, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
          {isPilotPaymentsDisabled ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl bg-stone-100 text-stone-500 cursor-not-allowed"
            >
              {t.home.paymentsDisabledPilot}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isMerchant) {
                  navigateTo({ type: 'merchant_dashboard', tab: 'subscription' });
                } else {
                  openAuthModal('register', 'merchant');
                }
              }}
              className="w-full min-h-[42px] py-2.5 px-4 text-xs font-bold rounded-xl bg-[#0F5132] hover:bg-[#0A3822] text-white transition-colors cursor-pointer"
            >
              {t.home.chooseStarter}
            </button>
          )}
        </div>

        {/* Business Pro */}
        <div className="p-6 rounded-2xl bg-white border border-stone-200 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-stone-900">{t.home.plans.business.name}</h2>
            <p className="text-xs text-stone-500 mt-0.5 mb-5">{t.home.plans.business.tagline}</p>
            <div className="mb-6 pb-5 border-b border-stone-100">
              <span className="text-3xl font-extrabold font-mono text-stone-900 tabular-nums">
                {formatXOF(getPlanAmountXOF('business', pricingCycle))}
              </span>
              <span className="text-xs text-stone-500">
                {' '}
                / {pricingCycle === 'monthly' ? t.home.perMonth : t.home.perYear}
              </span>
            </div>
            <ul className="space-y-2.5 text-xs text-stone-600 mb-6">
              {t.home.plans.business.features.map((feat, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
          {isPilotPaymentsDisabled ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl bg-stone-100 text-stone-500 cursor-not-allowed"
            >
              {t.home.paymentsDisabledPilot}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isMerchant) {
                  navigateTo({ type: 'merchant_dashboard', tab: 'subscription' });
                } else {
                  openAuthModal('register', 'merchant');
                }
              }}
              className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold rounded-xl border border-stone-300 text-stone-800 hover:bg-stone-50 transition-colors cursor-pointer"
            >
              {t.home.chooseBusiness}
            </button>
          )}
        </div>
      </div>

      {/* Pilot notice or Local Mobile Money Details */}
      {isPilotPaymentsDisabled ? (
        <div className="pt-6 border-t border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <h3 className="text-sm font-bold text-stone-900">{t.home.pilotTitle}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">{t.home.pilotDesc}</p>
          </div>
          <span className="text-xs font-semibold text-[#0F5132] whitespace-nowrap shrink-0">
            {t.home.pilotActiveBadge}
          </span>
        </div>
      ) : (
        <div className="pt-6 border-t border-stone-200 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-1">
            <p className="font-bold text-stone-900">
              {MINISTORE_PAYMENT_CONFIG.moov.name} ·{' '}
              <span className="font-mono text-[#0F5132]">
                {MINISTORE_PAYMENT_CONFIG.moov.ussdCode}
              </span>
            </p>
            <p className="text-stone-700">
              {t.home.momoOfficialNumber}{' '}
              <strong className="font-mono">{MINISTORE_PAYMENT_CONFIG.moov.phoneFormatted}</strong>
            </p>
            <p className="text-stone-500">{t.home.momoMoovHint}</p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-stone-900">
              {MINISTORE_PAYMENT_CONFIG.yas.name} ·{' '}
              <span className="font-mono text-[#0F5132]">
                {MINISTORE_PAYMENT_CONFIG.yas.ussdCode}
              </span>
            </p>
            <p className="text-stone-700">
              {t.home.momoOfficialNumber}{' '}
              <strong className="font-mono">{MINISTORE_PAYMENT_CONFIG.yas.phoneFormatted}</strong>
            </p>
            <p className="text-stone-500">{t.home.momoYasHint}</p>
          </div>
        </div>
      )}

      {/* FAQ Hidden Behind Dedicated Button */}
      <div className="pt-4 border-t border-stone-200 space-y-5">
        <button
          type="button"
          onClick={() => setShowFaq((prev) => !prev)}
          aria-expanded={showFaq}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-white hover:bg-stone-50 border border-stone-300 rounded-xl text-xs font-semibold text-stone-800 transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-[#0F5132] shrink-0" />
          <span>{showFaq ? t.home.faqToggleHide : t.home.faqToggleShow}</span>
          <ChevronDown
            className={`w-4 h-4 text-stone-500 transition-transform ${showFaq ? 'rotate-180' : ''}`}
          />
        </button>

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
    </div>
  );
};
