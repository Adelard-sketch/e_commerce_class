import { useCallback, useEffect, useState } from 'react';
import { t as translate, getCurrentLanguage, setLanguage, intlLocale } from '../i18n/config';

/**
 * const { t, lang } = useTranslation();
 * Re-renders the component when the visitor switches language.
 */
export const useTranslation = () => {
  const [language, setLanguageState] = useState(getCurrentLanguage);

  useEffect(() => {
    const handle = (event) => setLanguageState(event.detail.language);
    window.addEventListener('languageChange', handle);
    // The language may have changed between the first render and this effect.
    setLanguageState(getCurrentLanguage());
    return () => window.removeEventListener('languageChange', handle);
  }, []);

  const t = useCallback((key, vars) => translate(key, language, vars), [language]);

  return {
    t,
    lang: language,
    locale: intlLocale(language),
    i18n: { language, changeLanguage: setLanguage },
  };
};

export default useTranslation;
