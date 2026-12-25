import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Language,
  loadInitialLanguage,
  persistLanguage,
  TRANSLATIONS,
  TranslationDictionary
} from '../lib/i18n';

interface LanguageContextValue {
  language: Language;
  isEwe: boolean;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: TranslationDictionary;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => loadInitialLanguage());

  useEffect(() => {
    persistLanguage(language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language === 'ee' ? 'ee' : 'fr';
    }
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang === 'ee' ? 'ee' : 'fr');
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'fr' ? 'ee' : 'fr'));
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      isEwe: language === 'ee',
      setLanguage,
      toggleLanguage,
      t: TRANSLATIONS[language]
    }),
    [language, setLanguage, toggleLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
