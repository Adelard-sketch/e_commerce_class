/*
This page collects order and payment details.
AI contribution: 64%; Personal effort: 36%.
I used AI to connect the order form with payment choices.
Clear checks at checkout help prevent incomplete orders.
*/

import React, { useContext, useEffect, useMemo, useState } from 'react';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useNavigate, Link } from 'react-router-dom';
import usePaymentMethods from '../hooks/usePaymentMethods';
import { useTranslation } from '../hooks/useTranslation';
import './Checkout.css';
import { convertAmount, formatMoney, roundMoney, formatRate, rateSourceLabel } from '../utils/money';
import orderService from '../services/order.service';
import promoService from '../services/promo.service';
import { errorMessage } from '../context/ToastContext';
import { CreditCard, Smartphone } from 'lucide-react';

export default function Checkout() {
  const { t, lang, locale } = useTranslation();
  const { items, totals, currencies, pricing } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const { currency: displayCurrency, rate, refreshRate, locations, city, cityInfo, setCity } = usePreferences();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: '',
    address: '',
    zipCode: '',
  });
  const { methods: enabledMethods, loaded: paymentOptionsLoaded } = usePaymentMethods();
  const [paymentMethod, setPaymentMethod] = useState('card');
  useEffect(() => {
    if (paymentOptionsLoaded && !enabledMethods.includes(paymentMethod)) setPaymentMethod(enabledMethods[0]);
  }, [enabledMethods, paymentMethod, paymentOptionsLoaded]);
  // Pay in the cart's own currency when it has only one; otherwise in the visitor's display currency.
  const [payCurrency, setPayCurrency] = useState(() => (currencies.length === 1 ? currencies[0] : displayCurrency));
  const [rateAccepted, setRateAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState('');

  // Always quote with the latest published rate on this page.
  useEffect(() => { refreshRate().catch(() => {}); }, [refreshRate]);
  // Any change to what is being converted must be confirmed again.
  useEffect(() => { setRateAccepted(false); }, [payCurrency, rate?.rate]);

  const usdToCdf = rate?.rate;
  const needsConversion = items.some((it) => it.currency && it.currency !== payCurrency);

  // Every line in the currency the customer pays in (converted explicitly when needed).
  const lines = useMemo(() => items.map((it) => {
    const listed = roundMoney((it.price || 0) * (it.qty || 1), it.currency);
    const unit = convertAmount(it.price, it.currency, payCurrency, usdToCdf);
    const amount = unit === null ? null : roundMoney(unit * (it.qty || 1), payCurrency);
    return { ...it, listed, amount, converted: it.currency !== payCurrency };
  }), [items, payCurrency, usdToCdf]);

  const subtotal = lines.every((l) => l.amount !== null) ? roundMoney(lines.reduce((sum, l) => sum + l.amount, 0), payCurrency) : null;
  const count = items.reduce((n, it) => n + (it.qty || 1), 0);
  const promoValid = appliedPromo && count >= (appliedPromo.minItems || 1);
  const discountAmount = promoValid && subtotal !== null ? promoService.calculateDiscount(subtotal, appliedPromo, payCurrency, usdToCdf) : 0;
  const finalTotal = subtotal === null ? null : roundMoney(Math.max(0, subtotal - discountAmount), payCurrency);
  const money = (value, code = payCurrency) => formatMoney(value, code, { lang });
  const rateTime = rate?.fetchedAt ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(rate.fetchedAt)) : '';
  const sourceLabel = rateSourceLabel(rate?.source, t);
  const deliveryNote = cityInfo?.deliveryInfo?.[lang] || cityInfo?.deliveryInfo?.fr || '';

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleApplyPromo = async () => {
    setPromoError('');
    if (!promoCode.trim()) { setPromoError(t('Please enter a promo code')); return; }
    setPromoLoading(true);
    try {
      const promo = await promoService.validatePromoCode(promoCode);
      if (count < (promo.minItems || 1)) {
        setPromoError(t('You need at least {min} items to use this promo code. You have {count}.', { min: promo.minItems, count }));
        return;
      }
      setAppliedPromo(promo);
    } catch (err) {
      setPromoError(errorMessage(err, t('Invalid promo code')));
      setAppliedPromo(null);
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = () => { setAppliedPromo(null); setPromoCode(''); setPromoError(''); };

  if (!user) {
    return (
      <div className="checkout-page">
        <div className="auth-guard">
          <div className="auth-guard-card">
            <h2>{t('Sign in to check out')}</h2>
            <p>{t('Your cart is saved. Sign in to enter your delivery details and pay.')}</p>
            <Link to="/login" className="btn-primary-full">{t('header.login')}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="checkout-page">
        <div className="auth-guard">
          <div className="auth-guard-card">
            <h2>{t('cart.cartEmpty')}</h2>
            <p>{t('Add products to your cart before checking out.')}</p>
            <Link to="/shop" className="btn-primary-full">{t('shopping.continueShopping')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const { name, email, phone, address, zipCode } = form;
    if (!name || !email || !phone || !address) { setError(t('Please fill in all delivery details.')); return; }
    if (!cityInfo) { setError(t('Please choose your delivery city.')); return; }
    if (pricing) { setError(t('Prices are being updated. Please wait a moment.')); return; }
    if (needsConversion && !rateAccepted) { setError(t('Please confirm the currency conversion before continuing.')); return; }

    setLoading(true);
    try {
      const orderData = await orderService.createOrder({
        items: items.map((item) => ({ product: item._id, qty: item.qty || 1 })),
        currency: payCurrency,
        exchangeRate: needsConversion ? usdToCdf : undefined,
        location: cityInfo.slug,
        paymentMethod,
        promoCode: promoValid ? appliedPromo.code : undefined,
        shippingAddress: {
          name, email, phone, address, street: address, city: cityInfo.name, country: t('DR Congo'), zipCode: zipCode || null,
        },
      });
      navigate('/payment', { state: { orderData } });
    } catch (err) {
      const data = err?.response?.data;
      if (err?.response?.status === 409 && data?.code === 'EXCHANGE_RATE_CHANGED') {
        await refreshRate().catch(() => {});
        setRateAccepted(false);
      }
      setError(errorMessage(err, t('Your order could not be created. Please try again.')));
      setLoading(false);
    }
  };

  return (
    <div className="checkout-page">
      <div className="checkout-body">
        <div className="checkout-left">
          <div className="co-card">
            <SectionTitle label={t('Delivery information')} />
            <form id="checkout-form" onSubmit={handleSubmit} noValidate>
              <div className="form-row-2">
                <FormField label={`${t('Full name')} *`} id="name">
                  <input id="name" type="text" value={form.name} onChange={set('name')} autoComplete="name" required />
                </FormField>
                <FormField label={`${t('Email address')} *`} id="email">
                  <input id="email" type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
                </FormField>
              </div>
              <div className="form-row-2">
                <FormField label={`${t('Phone number')} *`} id="phone">
                  <input id="phone" type="tel" value={form.phone} onChange={set('phone')} placeholder={t('+243 9XX XXX XXX')} autoComplete="tel" required />
                </FormField>
                <FormField label={`${t('Delivery city')} *`} id="city">
                  <select id="city" value={city || ''} onChange={(e) => setCity(e.target.value || null)} required>
                    <option value="">{t('Choose a city')}</option>
                    {locations.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
                  </select>
                </FormField>
              </div>
              {deliveryNote && <p className="co-note">{deliveryNote}</p>}
              <FormField label={`${t('Delivery address')} *`} id="address">
                <textarea id="address" value={form.address} onChange={set('address')} placeholder={t('Neighbourhood, avenue, number and a landmark')} rows={3} required />
              </FormField>
              <FormField label={t('Postal code (if any)')} id="zipCode">
                <input id="zipCode" type="text" value={form.zipCode} onChange={set('zipCode')} placeholder={t('Optional')} />
              </FormField>
            </form>
          </div>

          <div className="co-card section-gap">
            <SectionTitle label={t('Payment currency')} />
            <div className="pay-opts" role="radiogroup" aria-label={t('Payment currency')}>
              {['USD', 'CDF'].map((code) => (
                <label key={code} className={`pay-opt ${payCurrency === code ? 'active' : ''}`}>
                  <input type="radio" name="currency" value={code} checked={payCurrency === code} onChange={() => setPayCurrency(code)} />
                  <div>
                    <div className="pay-label">{code === 'USD' ? t('US dollars (USD)') : t('Congolese francs (CDF)')}</div>
                    <div className="pay-sub">{totals[code] !== undefined ? t('{amount} of your items are priced in {code}', { amount: money(totals[code], code), code }) : t('No item is priced in {code}', { code })}</div>
                  </div>
                </label>
              ))}
            </div>
            {needsConversion && (
              <div className="co-conversion" role="note">
                {usdToCdf ? (
                  <>
                    <p><strong>{t('Currency conversion')}</strong></p>
                    <p>{t('Items priced in another currency are converted at 1 USD = {rate} CDF ({source}, updated {time}).', { rate: formatRate(usdToCdf, { lang }), source: sourceLabel, time: rateTime })}</p>
                    <label className="co-accept">
                      <input type="checkbox" checked={rateAccepted} onChange={(e) => setRateAccepted(e.target.checked)} />
                      <span>{t('I agree to pay {total} in {code} using this exchange rate.', { total: finalTotal === null ? '…' : money(finalTotal), code: payCurrency })}</span>
                    </label>
                  </>
                ) : (
                  <p className="co-warning">{t('No exchange rate is available right now. Pay in the currency of your items or try again later.')}</p>
                )}
              </div>
            )}
          </div>

          <div className="co-card section-gap">
            <SectionTitle label={t('Payment method')} />
            <div className="pay-opts">
              {[
                { value: 'mobile', label: t('Mobile money'), sub: 'Choose a network on Paystack checkout', icon: Smartphone },
                { value: 'card', label: t('Credit / debit card'), sub: 'Visa, Mastercard', icon: CreditCard },
              ].filter((opt) => enabledMethods.includes(opt.value) || opt.value === 'mobile').map((opt) => {
                const available = enabledMethods.includes(opt.value);
                return (
                  <label key={opt.value} className={`pay-opt ${paymentMethod === opt.value ? 'active' : ''} ${available ? '' : 'unavailable'}`}>
                    <input type="radio" name="payment" value={opt.value} checked={available && paymentMethod === opt.value} disabled={!available} onChange={() => setPaymentMethod(opt.value)} />
                    <div className="pay-ico" aria-hidden="true"><opt.icon size={19} /></div>
                    <div>
                      <div className="pay-label">{t(opt.label)}</div>
                      <div className="pay-sub">{available ? t(opt.sub) : t('Not available yet')}</div>
                    </div>
                  </label>
                );
              })}
            </div>

            {error && <div className="error-box" role="alert">{error}</div>}

            <button type="submit" form="checkout-form" className="btn-submit" disabled={loading || finalTotal === null || (needsConversion && (!usdToCdf || !rateAccepted))}>
              {loading ? <><span className="spinner" /> {t('Processing…')}</> : t('Continue to payment')}
            </button>
          </div>
        </div>

        <div className="checkout-right">
          <div className="co-card">
            <SectionTitle label={t('Order summary')} />
            <div className="sum-items">
              {lines.map((it) => (
                <div key={it._id} className="sum-item">
                  <div>
                    <div className="si-name">{it.name}</div>
                    <div className="si-qty">{t('Qty: {count}', { count: it.qty || 1 })}</div>
                    {it.converted && <div className="si-qty">{t('Listed at {amount}', { amount: money(it.listed, it.currency) })}</div>}
                  </div>
                  <div className="si-price">{it.amount === null ? '—' : money(it.amount)}</div>
                </div>
              ))}
            </div>
            <div className="sum-divider" />

            <div className="promo-section">
              {!appliedPromo ? (
                <div>
                  <label htmlFor="promo" className="promo-label">{t('Have a promo code?')}</label>
                  <div className="promo-row">
                    <input id="promo" type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder={t('Enter code')} />
                    <button type="button" onClick={handleApplyPromo} disabled={promoLoading || !promoCode.trim()}>
                      {promoLoading ? t('Checking…') : t('Apply')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="promo-applied">
                  <div className="promo-applied-head">
                    <strong>✓ {t('Promo applied: {code}', { code: appliedPromo.code })}</strong>
                    <button type="button" onClick={handleRemovePromo}>{t('Remove')}</button>
                  </div>
                  {promoValid && <div className="promo-applied-sub">{promoService.getDiscountDescription(appliedPromo)}</div>}
                </div>
              )}
              {promoError && <div className="promo-error" role="alert">{promoError}</div>}
            </div>

            <div className="sum-rows">
              <div className="s-row"><span>{t('Subtotal')}</span><span>{subtotal === null ? '—' : money(subtotal)}</span></div>
              <div className="s-row"><span>{t('Delivery')}</span><span className="val-free">{t('Free')}</span></div>
              {discountAmount > 0 && (
                <div className="s-row s-discount"><span>{t('Discount')}</span><span>-{money(discountAmount)}</span></div>
              )}
            </div>
            <div className="s-total-row">
              <span className="s-total-label">{t('Total to pay')}</span>
              <span className="s-total-val">{finalTotal === null ? '—' : money(finalTotal)}</span>
            </div>
            <p className="co-small">{t('Charged in {code}. The server checks every price again when the order is created.', { code: payCurrency })}</p>
          </div>
        </div>
      </div>
    </div>
  );
}


function SectionTitle({ label }) {
  return (
    <div className="section-title">
      <span className="section-dot" />
      {label}
    </div>
  );
}

function FormField({ label, id, children }) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}
