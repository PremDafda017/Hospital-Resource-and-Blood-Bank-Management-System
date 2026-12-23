import React, { createContext, useContext, useState, useCallback } from "react";
import { TRANSLATIONS, SUPPORTED_LANGUAGES } from "../i18n/translations";

const I18nContext = createContext();

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      lang: "en",
      setLanguage: () => {},
      t: (key, fallback) => TRANSLATIONS.en[key] || fallback || key,
      languages: SUPPORTED_LANGUAGES,
    };
  }
  return ctx;
}

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem("hemocare_lang");
      return TRANSLATIONS[saved] ? saved : "en";
    } catch (_) {
      return "en";
    }
  });

  const setLanguage = useCallback((code) => {
    const valid = TRANSLATIONS[code] ? code : "en";
    setLang(valid);
    try {
      localStorage.setItem("hemocare_lang", valid);
    } catch (_) {}
  }, []);

  const t = useCallback(
    (key, fallback) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || fallback || key,
    [lang]
  );

  return (
    <I18nContext.Provider value={{ lang, setLanguage, t, languages: SUPPORTED_LANGUAGES }}>
      {children}
    </I18nContext.Provider>
  );
}
