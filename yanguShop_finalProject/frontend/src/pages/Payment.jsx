/*
This page continues payment for an order.
AI contribution: 60%; Personal effort: 40%.
AI helped me connect Paystack checkout with card and mobile money.
People should know which payment method they selected before paying.
*/

import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import paymentService from '../services/payment.service';
import { formatMoney } from '../utils/money';
import usePaymentMethods from '../hooks/usePaymentMethods';
import { useTranslation } from '../hooks/useTranslation';
import OrderTotals from '../components/common/OrderTotals';
import './Payment.css';

const CARD_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="1" y="4" width="22" height="16" rx="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
  </svg>
);
const PHONE_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="5" y="2" width="14" height="20" rx="2" />
    <line x1="12" y1="18" x2="12.01" y2="18" />
  </svg>
);

/* Payment is completed on the provider's secure page; available methods depend on the merchant account. */
const METHODS = [
  { id: 'card', label: 'Credit / debit card', sub: 'Visa, Mastercard', iconStroke: '#053262', icon: CARD_ICON },
  { id: 'mobile', label: 'Mobile money', sub: 'Choose a network on Paystack checkout', iconStroke: '#9a4f0f', icon: PHONE_ICON },
];

export default function Payment() {
  const { t, lang } = useTranslation();
  const navigate  = useNavigate();
  const location  = useLocation();
  const { methods: enabledMethods, loaded: paymentOptionsLoaded } = usePaymentMethods();
  const [method, setMethod] = useState(() => location.state?.orderData?.paymentMethod?.type || 'card');
  useEffect(() => {
    if (paymentOptionsLoaded && !enabledMethods.includes(method)) setMethod(enabledMethods[0]);
  }, [enabledMethods, method, paymentOptionsLoaded]);
  const [step, setStep] = useState('input'); // input | processing | success
  const [error, setError] = useState('');

  const orderData = location.state?.orderData;

  useEffect(() => {
    if (!orderData) navigate('/checkout');
  }, [orderData, navigate]);

  if (!orderData) return null;

  const handlePayment = async () => {
    setError('');

    setStep('processing');
    try {
      const payload = {
        amount:      orderData.total,
        currency:    orderData.currency,
        order:       orderData._id,
        redirectUrl: `${window.location.origin}${process.env.PUBLIC_URL || ''}/payment/complete`,
        method,
      };

      const resp = await paymentService.initiatePayment(payload);
      if (resp?.paymentId) {
        sessionStorage.setItem('pendingPaymentId', String(resp.paymentId));
        sessionStorage.setItem('pendingPaymentMethod', method);
      }
      if (resp?.checkoutUrl) {
        window.location.href = resp.checkoutUrl;
      } else {
        throw new Error(t('The payment page could not be opened. Please try again.'));
      }
    } catch (err) {
      setError(err.message || t('The payment could not be started. Please try again.'));
      setStep('input');
    }
  };

  return (
    <div className="pay-page">
      {/* Header */}
      <div className="pay-hdr">
        <div className="pay-hdr-inner">
          <button className="back-btn" onClick={() => navigate('/checkout')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            {t('Back to checkout')}
          </button>

          <div className="progress-steps">
            <Step label={t('Cart')}     state="done" num="✓" />
            <StepLine done />
            <Step label={t('Checkout')} state="done" num="✓" />
            <StepLine />
            <Step label={t('Payment')}  state="active" num="3" />
          </div>

          <div className="ssl-badge">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            {t('256-bit SSL')}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="pay-body">
        <div className="pay-left">
          {/* Method selector */}
          <div className="pay-card">
            <SectionTitle label={t('Payment method')} />
            <div className="methods">
              {METHODS.filter((m) => enabledMethods.includes(m.id) || m.id === 'mobile').map(m => {
                const available = enabledMethods.includes(m.id);
                return (
                  <label key={m.id} className={`method ${method === m.id ? 'active' : ''} ${available ? '' : 'unavailable'}`} aria-disabled={!available}>
                    <input
                      type="radio" name="method" value={m.id}
                      checked={available && method === m.id}
                      disabled={!available}
                      onChange={() => { setMethod(m.id); setError(''); }}
                    />
                    <div className="method-ico" style={{ color: m.iconStroke }}>{m.icon}</div>
                    <div className="method-text">
                      <h4>{t(m.label)}</h4>
                      <p>{available
                        ? t(m.sub)
                        : t('Not available yet')}</p>
                    </div>
                    <div className="method-check">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                        <polyline points="20,6 9,17 4,12" />
                      </svg>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Card form */}
          {step === 'input' && method === 'card' && (
            <div className="pay-card">
              <SectionTitle label={t('Secure card payment')} />
              <div className="info-tip">
                {t('You will enter your card details securely on the payment provider checkout page.')}
              </div>
            </div>
          )}

          {/* Mobile form */}
          {step === 'input' && method === 'mobile' && (
            <div className="pay-card">
              <SectionTitle label={t('Mobile money')} />
              <div className="info-tip">
                {t('Choose a mobile money network on Paystack secure checkout.')}
              </div>
            </div>
          )}

          {/* Processing */}
          {step === 'processing' && (
            <div className="pay-card processing-state">
              <div className="processing-spinner" />
              <h2>{t('Processing payment…')}</h2>
              <p>{t('Please do not close this page')}</p>
            </div>
          )}

          {/* Error */}
          {error && step === 'input' && (
            <div className="error-box">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
              </svg>
              {error}
            </div>
          )}

          {/* Pay button */}
          {step === 'input' && (
            <div className="pay-card">
              <button className="btn-pay" onClick={handlePayment}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                {t('Pay {amount}', { amount: formatMoney(orderData.total, orderData.currency, { lang }) })}
              </button>
              <p className="pay-terms">
                {t('By clicking Pay you agree to our')} {t('payment terms')}
              </p>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="pay-right">
          <OrderSummary orderData={orderData} />

          <div className="trust-row">
            {[
              { bg: '#e8f7ef', stroke: '#226b20', label: 'SSL secure',
                path: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /> },
              { bg: '#eef3f8', stroke: '#053262', label: 'Instant',
                path: <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /> },
              { bg: '#eef3f8', stroke: '#053262', label: 'Verified',
                path: <><path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="10" /></> },
            ].map(({ bg, stroke, label, path }) => (
              <div key={label} className="trust-item">
                <div className="trust-ico" style={{ background: bg }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2">{path}</svg>
                </div>
                <span className="trust-lbl">{t(label)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


function SectionTitle({ label }) {
  return (
    <div className="sec-title">
      <span className="sec-dot" />
      {label}
    </div>
  );
}

function Step({ label, state, num }) {
  return (
    <div className={`p-step p-step--${state}`}>
      <div className="p-step-num">{num}</div>
      <span className="p-step-label">{label}</span>
    </div>
  );
}

function StepLine({ done }) {
  return <div className={`p-step-line ${done ? 'p-step-line--done' : ''}`} />;
}

function OrderSummary({ orderData }) {
  const { t } = useTranslation();
  return (
    <div className="pay-card">
      <SectionTitle label={t('Order summary')} />
      <OrderTotals order={orderData} />
    </div>
  );
}
