import React, { useState } from 'react';
import { Coins, LocateFixed, MapPin, X } from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';
import { useTranslation } from '../../hooks/useTranslation';
import './PreferenceControls.css';

const CURRENCY_NAMES = { USD: 'US dollar', CDF: 'Congolese franc' };

/* Display currency (USD / CDF). Prices keep their own currency; this only chooses which
   currency approximate conversions are shown in, and the default currency at checkout. */
export function CurrencySelect({ compact = false }) {
  const { t } = useTranslation();
  const { currency, setCurrency, currencies } = usePreferences();
  return (
    <label className={`pc-select ${compact ? 'is-compact' : ''}`} title={t('Display currency')}>
      <Coins size={15} aria-hidden="true" />
      <span className="ys-sr-only">{t('Display currency')}</span>
      <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
        {currencies.map((code) => <option key={code} value={code}>{compact ? code : `${code} · ${t(CURRENCY_NAMES[code])}`}</option>)}
      </select>
    </label>
  );
}

/* City (Lubumbashi, Goma, … as configured by the admin). */
export function CitySelect({ compact = false }) {
  const { t } = useTranslation();
  const { city, setCity, locations } = usePreferences();
  if (!locations.length) return null;
  return (
    <label className={`pc-select ${compact ? 'is-compact' : ''}`} title={t('Your city')}>
      <MapPin size={15} aria-hidden="true" />
      <span className="ys-sr-only">{t('Your city')}</span>
      <select value={city || ''} onChange={(e) => setCity(e.target.value || null)}>
        <option value="">{t('All cities')}</option>
        {locations.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
      </select>
    </label>
  );
}

/* First-visit banner: detect the city with the browser's permission or let the visitor pick it. */
export function CityPrompt() {
  const { t } = useTranslation();
  const { showCityPrompt, locations, setCity, detectCity, detecting, detectError, dismissCityPrompt } = usePreferences();
  const [asked, setAsked] = useState(false);
  if (!showCityPrompt) return null;

  const errorText = {
    denied: t('Location access was refused. Please choose your city below.'),
    unavailable: t('Your location could not be determined. Please choose your city below.'),
    unsupported: t('Your browser cannot share your location. Please choose your city below.'),
    far: t('You seem to be outside our delivery cities. Please choose the city you are shopping for.'),
  }[detectError];

  return (
    <div className="pc-prompt" role="region" aria-label={t('Choose your city')}>
      <div className="ys-container pc-prompt-inner">
        <MapPin size={18} aria-hidden="true" className="pc-prompt-icon" />
        <p className="pc-prompt-text">
          <strong>{t('Where are you shopping from?')}</strong>{' '}
          {t('We show apartments and products available in your city first.')}
          {asked && errorText && <span className="pc-prompt-error" role="alert"> {errorText}</span>}
        </p>
        <div className="pc-prompt-actions">
          <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" disabled={detecting} onClick={() => { setAsked(true); detectCity(); }}>
            <LocateFixed size={15} aria-hidden="true" /> {detecting ? t('Locating…') : t('Use my location')}
          </button>
          {locations.map((l) => (
            <button key={l.slug} type="button" className="ys-btn ys-btn-primary ys-btn-sm" onClick={() => setCity(l.slug)}>{l.name}</button>
          ))}
          <button type="button" className="ys-icon-btn" onClick={dismissCityPrompt} aria-label={t('Not now')} title={t('Not now')}>
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
