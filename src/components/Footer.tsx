import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { LanguageSwitcher } from './LanguageSwitcher';

export const Footer: React.FC = () => {
  const { navigateTo } = useStore();
  const { t } = useLanguage();

  return (
    <footer className="bg-white border-t border-stone-200 text-stone-500 text-xs mt-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
          <span className="text-stone-600 font-medium">
            © {new Date().getFullYear()} MINISTORE Togo
          </span>
          <LanguageSwitcher variant="footer" />
        </div>

        <nav className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home', section: 'stores' })}
            className="hover:text-[#0F5132] transition-colors cursor-pointer font-medium text-stone-700"
          >
            {t.nav.stores}
          </button>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home', section: 'pricing' })}
            className="hover:text-[#0F5132] transition-colors cursor-pointer font-medium text-stone-700"
          >
            {t.nav.pricing}
          </button>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home', section: 'sell' })}
            className="hover:text-[#0F5132] transition-colors cursor-pointer"
          >
            {t.nav.sell}
          </button>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <button
            type="button"
            onClick={() => navigateTo({ type: 'order_tracking', orderCode: '' })}
            className="hover:text-[#0F5132] transition-colors cursor-pointer"
          >
            {t.nav.tracking}
          </button>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <button
            type="button"
            onClick={() => navigateTo({ type: 'privacy_policy' })}
            className="hover:text-[#0F5132] transition-colors cursor-pointer"
          >
            {t.footer.privacyPolicy}
          </button>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <button
            type="button"
            onClick={() => navigateTo({ type: 'data_deletion' })}
            className="hover:text-[#0F5132] transition-colors cursor-pointer"
          >
            {t.footer.dataDeletion}
          </button>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <a
            href="tel:+22897965138"
            className="hover:text-[#0F5132] transition-colors font-mono"
          >
            +228 97 96 51 38
          </a>
        </nav>
      </div>
    </footer>
  );
};
