import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, BellRing, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { formatXOF } from '../lib/togoData';

export const NewOrderAlertBanner: React.FC = () => {
  const { latestNewOrderAlert, dismissNewOrderAlert, navigateTo } = useStore();
  const { t } = useLanguage();

  const handleOpenOrders = () => {
    dismissNewOrderAlert();
    navigateTo({ type: 'merchant_dashboard', tab: 'orders' });
  };

  return (
    <AnimatePresence>
      {latestNewOrderAlert && (
        <motion.aside
          key={latestNewOrderAlert.triggeredAt}
          role="alert"
          aria-live="assertive"
          initial={{ opacity: 0, y: -16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-20 right-4 left-4 sm:left-auto sm:w-[24rem] z-[90] rounded-2xl bg-slate-900 text-white border border-slate-700 shadow-2xl p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0F5132] text-emerald-100 flex items-center justify-center shrink-0">
                <BellRing className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                  <span>{latestNewOrderAlert.isTest ? t.orderAlert.testTitle : t.orderAlert.newOrderTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white">
                    #{latestNewOrderAlert.order.orderCode}
                  </span>
                </div>
                <p className="text-sm font-bold text-white truncate mt-0.5">
                  {latestNewOrderAlert.order.customerInfo.fullName}
                </p>
                <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                  {latestNewOrderAlert.storeName} ·{' '}
                  {latestNewOrderAlert.order.items.reduce((sum, i) => sum + i.quantity, 0)} article
                  {latestNewOrderAlert.order.items.reduce((sum, i) => sum + i.quantity, 0) > 1 ? 's' : ''} ·{' '}
                  <strong className="text-white font-semibold">
                    {formatXOF(latestNewOrderAlert.order.totalXOF)}
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={dismissNewOrderAlert}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              aria-label={t.orderAlert.closeAria}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3.5 pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismissNewOrderAlert}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t.orderAlert.later}
            </button>
            <button
              type="button"
              onClick={handleOpenOrders}
              className="px-3.5 py-1.5 bg-[#0F5132] hover:bg-[#146c43] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{t.orderAlert.viewOrder}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
