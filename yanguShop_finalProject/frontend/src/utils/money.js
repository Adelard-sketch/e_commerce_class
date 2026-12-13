import { getCurrentLanguage, intlLocale } from '../i18n/config';

/*
 * Money helpers for the DRC market. Amounts always travel with their currency code.
 * CDF and USD are separate currencies: never add them together without convertAmount().
 */
export const CURRENCIES = ['CDF', 'USD'];
export const DECIMALS = { CDF: 0, USD: 2, UGX: 0 };

const formatters = new Map();
function formatter(locale, currency, compact) {
  const key = `${locale}|${currency}|${compact}`;
  if (!formatters.has(key)) {
    const digits = DECIMALS[currency] ?? 2;
    formatters.set(key, new Intl.NumberFormat(locale, compact
      ? { style: 'currency', currency, currencyDisplay: 'code', notation: 'compact', maximumFractionDigits: 1 }
      : { style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: digits, maximumFractionDigits: digits }));
  }
  return formatters.get(key);
}

export function normalizeCurrency(code, fallback = 'USD') {
  const upper = String(code || '').toUpperCase();
  return DECIMALS[upper] !== undefined ? upper : fallback;
}

/** "USD 12.50" / "12,50 USD" / "28 000 CDF", following the visitor's language. */
export function formatMoney(amount, currency = 'USD', { lang, compact = false } = {}) {
  const code = normalizeCurrency(currency);
  const n = Number(amount);
  const value = Number.isFinite(n) ? n : 0;
  try {
    // Non-breaking spaces from Intl are kept so amounts never wrap mid-number.
    return formatter(intlLocale(lang || getCurrentLanguage()), code, compact).format(value);
  } catch {
    return `${code} ${value.toFixed(DECIMALS[code] ?? 2)}`;
  }
}

/** An exchange rate as a plain number ("2 317" / "2,317.5"), for "1 USD = {rate} CDF". */
export function formatRate(rate, { lang } = {}) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return '—';
  try {
    return new Intl.NumberFormat(intlLocale(lang || getCurrentLanguage()), { maximumFractionDigits: 4 }).format(n);
  } catch {
    return String(n);
  }
}

/** Where a rate came from, in the visitor's language when it is one of ours. */
export function rateSourceLabel(source, t) {
  if (!source || source === 'manual') return t('set by YanguShop');
  return source;
}

export function roundMoney(amount, currency) {
  const digits = DECIMALS[normalizeCurrency(currency)] ?? 2;
  const factor = 10 ** digits;
  return Math.round((Number(amount) || 0) * factor) / factor;
}

/**
 * Explicit USD↔CDF conversion with the published USD→CDF rate. Returns null when no rate is
 * available, so callers never show a made-up amount.
 */
export function convertAmount(amount, from, to, usdToCdf) {
  const src = normalizeCurrency(from);
  const dst = normalizeCurrency(to);
  if (src === dst) return roundMoney(amount, dst);
  const rate = Number(usdToCdf);
  if (!rate || rate <= 0) return null;
  if (src === 'USD' && dst === 'CDF') return roundMoney(amount * rate, 'CDF');
  if (src === 'CDF' && dst === 'USD') return roundMoney(amount / rate, 'USD');
  return null;
}

/** Groups amounts by currency: [{amount, currency}] → { USD: 12.5, CDF: 28000 }. */
export function sumByCurrency(entries) {
  return entries.reduce((totals, { amount, currency }) => {
    const code = normalizeCurrency(currency);
    totals[code] = roundMoney((totals[code] || 0) + (Number(amount) || 0), code);
    return totals;
  }, {});
}

/** "USD 40.00 + 28 000 CDF" for a per-currency total object. */
export function formatTotals(totals, options) {
  const entries = Object.entries(totals || {}).filter(([, v]) => Number(v) !== 0);
  if (!entries.length) return formatMoney(0, options?.fallbackCurrency || 'USD', options);
  return entries.map(([code, value]) => formatMoney(value, code, options)).join(' + ');
}
