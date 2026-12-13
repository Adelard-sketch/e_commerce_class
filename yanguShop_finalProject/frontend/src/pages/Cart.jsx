/*
This page lets shoppers review items and totals.
AI contribution: 60%; Personal effort: 40%.
AI helped me keep item quantities, prices, and totals in sync.
Every quantity change must update the amount shown to the shopper.
*/

import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShieldCheck, ShoppingCart, Trash2, Truck, Package } from 'lucide-react';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { resolveImageUrl } from '../services/product.service';
import { formatMoney, formatTotals } from '../utils/money';
import { useTranslation } from '../hooks/useTranslation';
import { usePreferences } from '../context/PreferencesContext';
import { ConfirmDialog, EmptyState } from '../components/ui';
import './Cart.css';


export default function Cart() {
  const { t, lang } = useTranslation();
  const { items, remove, updateQty, clear, totals, mixedCurrencies, count } = useContext(CartContext);
  const { convert, rate } = usePreferences();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);
  const totalText = formatTotals(totals, { lang });
  // Explicit, informative conversion of the whole cart (the checkout lets the customer choose).
  const approx = (code) => {
    if (!mixedCurrencies || !rate?.rate) return null;
    let sum = 0;
    for (const [c, v] of Object.entries(totals)) {
      const x = convert(v, c, code);
      if (x === null) return null;
      sum += x;
    }
    return formatMoney(sum, code, { lang });
  };

  const checkout = () => {
    if (user) navigate('/checkout');
    else navigate('/login', { state: { from: { pathname: '/checkout' } } });
  };

  if (items.length === 0) {
    return (
      <div className="cart-page ys-container">
        <h1 className="cart-title">{t('Your cart')}</h1>
        <div className="ys-card">
          <EmptyState
            icon={ShoppingCart}
            title={t('Your cart is empty')}
            message={t('Browse the shop and add the products you like. They will stay here even if you close the page.')}
            action={(
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <Link to="/shop" className="ys-btn ys-btn-primary">{t('Start shopping')}</Link>
                <Link to="/apartments" className="ys-btn ys-btn-secondary">{t('Find an apartment')}</Link>
              </div>
            )}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page ys-container">
      <div className="cart-head">
        <div>
          <h1 className="cart-title">{t('Your cart')}</h1>
          <p className="ys-muted cart-count">{count === 1 ? t('1 item') : t('{count} items', { count })}</p>
        </div>
        <Link to="/shop" className="ys-btn ys-btn-ghost"><ArrowLeft size={16} /> {t('Continue shopping')}</Link>
      </div>

      <div className="cart-layout">
        <section className="ys-card cart-items" aria-label={t('Items in your cart')}>
          <ul>
            {items.map((item) => (
              <CartRow
                key={item._id}
                item={item}
                onRemove={() => remove(item._id)}
                onQty={(qty) => updateQty(item._id, qty)}
              />
            ))}
          </ul>
          <div className="cart-items-footer">
            <button type="button" className="ys-btn ys-btn-ghost ys-btn-sm" onClick={() => setConfirmClear(true)}>
              <Trash2 size={14} /> {t('Remove all items')}
            </button>
          </div>
        </section>

        <aside className="ys-card cart-summary" aria-label={t('Order summary')}>
          <h2 className="cart-summary-title">{t('Order summary')}</h2>
          <dl>
            {Object.entries(totals).map(([code, value]) => (
              <div key={code}><dt>{t('Items priced in {code}', { code })}</dt><dd>{formatMoney(value, code, { lang })}</dd></div>
            ))}
            <div><dt>{t('Delivery')}</dt><dd className="cart-free">{t('Free')}</dd></div>
            <div><dt>{t('Taxes')}</dt><dd>{t('Included')}</dd></div>
            <div className="cart-total"><dt>{t('Total')}</dt><dd>{totalText}</dd></div>
          </dl>
          {mixedCurrencies && (
            <p className="cart-note">
              {t('Your cart has prices in USD and CDF. They are not added together: at checkout you choose one currency and see the conversion before paying.')}
              {approx('USD') && <><br />{t('For information: about {usd} or {cdf} in total.', { usd: approx('USD'), cdf: approx('CDF') })}</>}
            </p>
          )}
          <p className="cart-note">{t('Have a promo code? You can apply it at checkout.')}</p>
          <button type="button" className="ys-btn ys-btn-primary ys-btn-lg ys-btn-block" onClick={checkout}>
            {user ? t('Proceed to checkout') : t('Sign in to check out')}
          </button>
          <Link to="/shop" className="ys-btn ys-btn-secondary ys-btn-block" style={{ marginTop: 8 }}>{t('Continue shopping')}</Link>
          <ul className="cart-trust">
            <li><ShieldCheck size={16} /> {t('Secure payment')}</li>
            <li><Truck size={16} /> {t('Free delivery')}</li>
          </ul>
        </aside>
      </div>

      {/* Sticky total + checkout on phones */}
      <div className="cart-mobile-bar">
        <div><span className="ys-muted">{t('Total')}</span><strong>{totalText}</strong></div>
        <button type="button" className="ys-btn ys-btn-primary" onClick={checkout}>{t('Checkout')}</button>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title={t('Empty your cart?')}
        message={t('All items will be removed from your cart.')}
        confirmLabel={t('Remove all')}
        onConfirm={() => { clear(); setConfirmClear(false); }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}

function CartRow({ item, onRemove, onQty }) {
  const { t, lang } = useTranslation();
  const money = (value) => (item.currency ? formatMoney(value, item.currency, { lang }) : t('Updating price…'));
  const [imgFailed, setImgFailed] = useState(false);
  const max = item.stock ? Math.min(item.stock, 99) : 99;
  const image = resolveImageUrl(item.image);

  return (
    <li className="cart-row">
      <Link to={`/product/${item._id}`} className="cart-thumb" aria-label={item.name}>
        {image && !imgFailed ? <img src={image} alt="" loading="lazy" onError={() => setImgFailed(true)} /> : <Package size={24} />}
      </Link>
      <div className="cart-row-info">
        <Link to={`/product/${item._id}`} className="cart-row-name">{item.name}</Link>
        <p className="cart-row-price">{t('{price} each', { price: money(item.price) })}</p>
        {item.stock && item.qty >= item.stock && <p className="cart-row-limit">{t('Only {count} available', { count: item.stock })}</p>}
      </div>
      <div className="cart-qty" role="group" aria-label={t('Quantity for {name}', { name: item.name })}>
        <button type="button" onClick={() => onQty(item.qty - 1)} disabled={item.qty <= 1} aria-label={t('Decrease quantity')}><Minus size={14} /></button>
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max={max}
          value={item.qty}
          onChange={(e) => { const v = parseInt(e.target.value, 10); if (!Number.isNaN(v)) onQty(v); }}
          aria-label={t('Quantity')}
        />
        <button type="button" onClick={() => onQty(item.qty + 1)} disabled={item.qty >= max} aria-label={t('Increase quantity')}><Plus size={14} /></button>
      </div>
      <p className="cart-row-total">{money(item.price * item.qty)}</p>
      <button type="button" className="ys-icon-btn danger cart-row-remove" onClick={onRemove} aria-label={t('Remove {name}', { name: item.name })} title={t('Remove')}>
        <Trash2 size={16} />
      </button>
    </li>
  );
}
