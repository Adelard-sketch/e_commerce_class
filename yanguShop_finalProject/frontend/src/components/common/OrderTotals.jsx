import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { formatMoney, roundMoney, formatRate, rateSourceLabel } from '../../utils/money';

/**
 * Lines and totals of a saved order, always in the order's own currency. When items were
 * converted from another currency, the listed price and the exchange rate used are shown too.
 */
export function orderCurrency(order) {
  return order?.currency || 'USD';
}

export function ExchangeRateNote({ order }) {
  const { t, lang, locale } = useTranslation();
  const rate = order?.exchangeRate;
  if (!rate?.rate) return null;
  const when = rate.at ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(rate.at)) : '';
  return (
    <p className="ys-rate-note">
      {t('Converted at 1 USD = {rate} CDF ({source}, {time}).', {
        rate: formatRate(rate.rate, { lang }),
        source: rateSourceLabel(rate.source, t),
        time: when,
      })}
    </p>
  );
}

export default function OrderTotals({ order, showItems = true }) {
  const { t, lang } = useTranslation();
  if (!order) return null;
  const code = orderCurrency(order);
  const money = (value, c = code) => formatMoney(value, c, { lang });
  const items = Array.isArray(order.items) ? order.items : [];
  const discount = Number(order.promoDiscount || order.discount || 0);

  return (
    <div className="ys-order-totals">
      {showItems && (
        <ul className="ys-order-lines">
          {items.map((it, i) => {
            const qty = it.qty || it.quantity || 1;
            const itemCurrency = it.currency || code;
            const listed = it.listedCurrency && it.listedCurrency !== itemCurrency;
            return (
              <li key={it.product || i}>
                <div>
                  <p className="ys-cell-title">{it.name || t('Item {n}', { n: i + 1 })}</p>
                  <p className="ys-cell-sub">
                    {qty} × {money(it.price, itemCurrency)}
                    {listed && <> · {t('listed at {amount}', { amount: money(it.listedPrice, it.listedCurrency) })}</>}
                  </p>
                </div>
                <strong>{money(roundMoney((it.price || 0) * qty, itemCurrency), itemCurrency)}</strong>
              </li>
            );
          })}
        </ul>
      )}
      <ul className="adm-summary ys-summary-box">
        <li><span>{t('Subtotal')}</span><span>{money(order.subtotal)}</span></li>
        {discount > 0 && <li><span>{order.promoCode ? t('Discount ({code})', { code: order.promoCode }) : t('Discount')}</span><span>-{money(discount)}</span></li>}
        <li><span>{t('Delivery')}</span><span>{Number(order.shipping) > 0 ? money(order.shipping) : t('Free')}</span></li>
        <li className="strong"><span>{t('Total ({code})', { code })}</span><span>{money(order.total)}</span></li>
      </ul>
      <ExchangeRateNote order={order} />
    </div>
  );
}
