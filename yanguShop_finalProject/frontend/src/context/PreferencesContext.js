import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './AuthContext';
import { getExchangeRate, getLocations } from '../services/locale.service';
import { savePreferences } from '../services/auth.service';
import { getCurrentLanguage, hasStoredLanguage, setLanguage } from '../i18n/config';
import { CURRENCIES, convertAmount } from '../utils/money';
import { t as tr } from '../i18n/config';

/*
 * The visitor's language, display currency and city.
 * - Saved in localStorage for guests and in the account (preferences) for signed-in users.
 * - A signed-in user's saved preference wins when they log in.
 * - Currency is independent of the city: changing city never changes the currency.
 */
export const PreferencesContext = createContext(null);

const KEYS = { currency: 'ys.currency', city: 'ys.city', cityPromptDismissed: 'ys.cityPromptDismissed' };
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => {
  try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* ignore */ }
};

/** Great-circle distance in km. */
function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

const DETECT_RADIUS_KM = 300;

export function PreferencesProvider({ children }) {
  const auth = useContext(AuthContext);
  const user = auth?.user;
  const updateUser = auth?.updateUser;

  const [currency, setCurrencyState] = useState(() => (CURRENCIES.includes(read(KEYS.currency)) ? read(KEYS.currency) : 'USD'));
  const [city, setCityState] = useState(() => read(KEYS.city) || null);
  const [locations, setLocations] = useState([]);
  const [rate, setRate] = useState(null);
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState('');
  const [promptDismissed, setPromptDismissed] = useState(() => read(KEYS.cityPromptDismissed) === '1');
  const appliedUserRef = useRef(null);

  // Cities and the exchange rate, loaded once (cached for 10 minutes across pages).
  useEffect(() => {
    let alive = true;
    getLocations().then((list) => { if (alive) setLocations(list); }).catch(() => {});
    getExchangeRate().then((data) => { if (alive) setRate(data); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const persist = useCallback((prefs) => {
    if (!user) return;
    savePreferences(prefs).then((saved) => { if (saved) updateUser?.(saved); }).catch(() => {});
  }, [user, updateUser]);

  // On sign-in (or the first profile refresh of a visit), apply the preferences saved in the
  // account: they win over this device's.
  useEffect(() => {
    if (!user || !user._fresh || appliedUserRef.current === user.id) return;
    appliedUserRef.current = user.id;
    const prefs = user.preferences || {};
    if (prefs.language) setLanguage(prefs.language);
    if (prefs.currency && CURRENCIES.includes(prefs.currency)) { setCurrencyState(prefs.currency); write(KEYS.currency, prefs.currency); }
    if (prefs.location) { setCityState(prefs.location); write(KEYS.city, prefs.location); }
    // First sign-in on this account: remember what the visitor already chose as a guest.
    const missing = {};
    if (!prefs.language && hasStoredLanguage()) missing.language = getCurrentLanguage();
    if (!prefs.currency && read(KEYS.currency)) missing.currency = read(KEYS.currency);
    if (!prefs.location && read(KEYS.city)) missing.location = read(KEYS.city);
    if (Object.keys(missing).length) savePreferences(missing).then((saved) => saved && updateUser?.(saved)).catch(() => {});
  }, [user, updateUser]);
  useEffect(() => { if (!user) appliedUserRef.current = null; }, [user]);

  // Language changes made anywhere are saved to the account too.
  useEffect(() => {
    const onChange = (event) => persist({ language: event.detail.language });
    window.addEventListener('languageChange', onChange);
    return () => window.removeEventListener('languageChange', onChange);
  }, [persist]);

  const setCurrency = useCallback((code) => {
    if (!CURRENCIES.includes(code)) return;
    setCurrencyState(code);
    write(KEYS.currency, code);
    persist({ currency: code });
  }, [persist]);

  const setCity = useCallback((slug) => {
    setCityState(slug || null);
    write(KEYS.city, slug || null);
    if (slug) { setPromptDismissed(true); write(KEYS.cityPromptDismissed, '1'); }
    persist({ location: slug || null });
  }, [persist]);

  const dismissCityPrompt = useCallback(() => {
    setPromptDismissed(true);
    write(KEYS.cityPromptDismissed, '1');
  }, []);

  /** Uses the browser's geolocation (with the visitor's permission) to pick the nearest city. */
  const detectCity = useCallback(() => new Promise((resolve) => {
    setDetectError('');
    if (!('geolocation' in navigator)) { setDetectError('unsupported'); resolve(null); return; }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition((pos) => {
      setDetecting(false);
      const here = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      const ranked = locations
        .filter((l) => Number.isFinite(l.latitude) && Number.isFinite(l.longitude))
        .map((l) => ({ ...l, km: distanceKm(here, l) }))
        .sort((a, b) => a.km - b.km);
      const nearest = ranked[0];
      if (nearest && nearest.km <= DETECT_RADIUS_KM) { setCity(nearest.slug); resolve(nearest); }
      else { setDetectError('far'); resolve(null); }
    }, (err) => {
      setDetecting(false);
      setDetectError(err && err.code === 1 ? 'denied' : 'unavailable');
      resolve(null);
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 30 * 60 * 1000 });
  }), [locations, setCity]);

  // If the visitor already allowed location access, detect the city silently on the first visit.
  useEffect(() => {
    if (city || !locations.length || !navigator.permissions?.query) return;
    navigator.permissions.query({ name: 'geolocation' })
      .then((status) => { if (status.state === 'granted') detectCity(); })
      .catch(() => {});
  }, [city, locations.length, detectCity]);

  const cityInfo = useMemo(() => locations.find((l) => l.slug === city) || null, [locations, city]);

  /** Converts an amount for display (never for payment). Returns null without a rate. */
  const convert = useCallback((amount, from, to = currency) => convertAmount(amount, from, to, rate?.rate), [rate, currency]);

  const refreshRate = useCallback(() => getExchangeRate({ fresh: true }).then((data) => { setRate(data); return data; }), []);

  const value = useMemo(() => ({
    currency, setCurrency, currencies: CURRENCIES,
    rate, refreshRate, convert,
    locations, city, cityInfo, setCity, detectCity, detecting, detectError,
    showCityPrompt: !city && !promptDismissed && locations.length > 0,
    dismissCityPrompt,
  }), [currency, setCurrency, rate, refreshRate, convert, locations, city, cityInfo, setCity, detectCity, detecting, detectError, promptDismissed, dismissCityPrompt]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error(tr('usePreferences must be used inside PreferencesProvider'));
  return ctx;
}
