import React from 'react';
import { LANGUAGES } from '../../i18n/config';
import { useTranslation } from '../../hooks/useTranslation';
import './LanguageSwitcher.css';

/* FR | EN | SW. The active language is underlined and announced; the choice is remembered
   on this device and, for signed-in users, saved in their account (PreferencesContext). */
export default function LanguageSwitcher({ variant = 'light' }) {
  const { t, lang, i18n } = useTranslation();
  return (
    <div className={`language-switcher ${variant === 'dark' ? 'is-dark' : ''}`} role="group" aria-label={t('Language')}>
      {LANGUAGES.map((item, index) => (
        <React.Fragment key={item.code}>
          {index > 0 && <span className="lang-divider" aria-hidden="true">|</span>}
          <button
            type="button"
            className={`lang-btn ${lang === item.code ? 'active' : ''}`}
            onClick={() => i18n.changeLanguage(item.code)}
            aria-pressed={lang === item.code}
            title={item.label}
            lang={item.code}
          >
            {item.short}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}
