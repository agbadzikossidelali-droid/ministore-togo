import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS } from '../lib/i18n';

interface LanguageSwitcherProps {
  variant?: 'header' | 'menu' | 'footer';
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'header',
  className = ''
}) => {
  const { language, setLanguage, t } = useLanguage();

  if (variant === 'menu') {
    return (
      <div
        role="group"
        aria-label={t.lang.ariaGroup}
        className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#FCFBF7] border border-stone-200 ${className}`}
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 whitespace-nowrap">
          <Globe className="w-4 h-4 text-[#0F5132] shrink-0" />
          <span>{t.lang.label}</span>
        </span>
        <div className="inline-flex items-center p-0.5 bg-stone-200/80 rounded-lg">
          {LANGUAGE_OPTIONS.map((opt) => {
            const isActive = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                aria-pressed={isActive}
                onClick={() => setLanguage(opt.code)}
                className={`min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#0F5132] text-white shadow-2xs'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <div
        role="group"
        aria-label={t.lang.ariaGroup}
        className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-stone-100 border border-stone-200 ${className}`}
      >
        <Globe className="w-3.5 h-3.5 text-[#0F5132] ml-1.5 mr-0.5 shrink-0" aria-hidden="true" />
        {LANGUAGE_OPTIONS.map((opt) => {
          const isActive = language === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              aria-pressed={isActive}
              onClick={() => setLanguage(opt.code)}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0F5132] text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={t.lang.ariaGroup}
      title={t.lang.switchTo}
      className={`inline-flex items-center p-0.5 bg-stone-100 border border-stone-200/90 rounded-lg shrink-0 ${className}`}
    >
      {LANGUAGE_OPTIONS.map((opt) => {
        const isActive = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={isActive}
            aria-label={opt.label}
            onClick={() => setLanguage(opt.code)}
            className={`min-h-[30px] px-2 py-1 text-[11px] font-bold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132] ${
              isActive
                ? 'bg-[#0F5132] text-white shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
};
