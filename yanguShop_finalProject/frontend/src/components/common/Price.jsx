import React from 'react';
import { usePreferences } from '../../context/PreferencesContext';
import { useTranslation } from '../../hooks/useTranslation';
import { formatMoney, normalizeCurrency, formatRate } from '../../utils/money';

/**
 * A price in its own currency, plus an approximate equivalent in the visitor's display currency
 * when they differ ("≈ 29 000 CDF"). The approximation is only informative: orders are charged in
 * the currency chosen at checkout, with the exchange rate shown there.
 */
export default function Price({ amount, currency, approx = true, className = '', compact = false }) {
  const { t, lang } = useTranslation();
  const { currency: display, convert, rate } = usePreferences();
  const code = normalizeCurrency(currency);
  const converted = approx && display !== code ? convert(amount, code, display) : null;
  const rateNote = rate?.rate
    ? t('Approximate conversion at 1 USD = {rate} CDF', { rate: formatRate(rate.rate, { lang }) })
    : '';
  return (
    <span className={`ys-price ${className}`}>
      <span className="ys-price-main">{formatMoney(amount, code, { lang, compact })}</span>
      {converted !== null && (
        <span className="ys-price-approx" title={rateNote}>≈ {formatMoney(converted, display, { lang, compact })}</span>
      )}
    </span>
  );
}
