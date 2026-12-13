/*
This page confirms a returned payment result.
AI contribution: 62%; Personal effort: 38%.
I used AI to handle Paystack returns and verify payment results.
A redirect alone does not prove that a payment succeeded.
*/

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import paymentService from '../services/payment.service';
import './Payment.css';
import { useTranslation } from '../hooks/useTranslation';

export default function PaymentComplete() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [status, setStatus] = useState('checking');
  const [error, setError] = useState('');
  const isRentalPayment = Boolean(sessionStorage.getItem('pendingRentalBookingId'));
  const isMobileMoneyPayment = sessionStorage.getItem('pendingPaymentMethod') === 'mobile';

  useEffect(() => {
    const pid = sessionStorage.getItem('pendingPaymentId');
    if (!pid) {
      setError(t('Missing payment reference'));
      setStatus('failed');
      return;
    }

    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      try {
        const res = await paymentService.getPaymentStatus(pid);
        if (res.status === 'paid') {
          sessionStorage.removeItem('pendingPaymentId');
          sessionStorage.removeItem('pendingPaymentMethod');
          sessionStorage.removeItem('pendingRentalBookingId');
          if (res.rentalBooking) {
            navigate('/dashboard');
            return;
          }
          navigate('/checkout-success', { state: { orderId: res.order || null } });
          return;
        }
        if (res.status === 'failed') {
          setStatus('failed');
          setError(t('Payment failed. Please try again.'));
          return;
        }
        // continue polling up to 20 attempts
        if (attempts < 20) setTimeout(poll, 2000);
        else {
          setStatus('timeout');
          setError(t('Payment pending — verification timed out.'));
        }
      } catch (err) {
        setError(err.message || t('Failed to check payment'));
        setStatus('failed');
      }
    };

    poll();
  }, [navigate, t]);

  return (
    <div className="payment-page">
      <div className="payment-container">
        <div className="payment-form-section">
          <div className="form-header">
            <h1>{t('Checking Payment Status')}</h1>
            <p>{t(isRentalPayment || isMobileMoneyPayment ? 'Approve the payment prompt sent to your phone.' : 'Please wait while we confirm your payment')}</p>
          </div>

          {status === 'checking' && (
            <div className="processing-state">
              <div className="spinner-large"></div>
              <h2>{t('Verifying...')}</h2>
            </div>
          )}

          {status === 'failed' && (
            <div className="error-alert">
              <p>{error}</p>
              <button className="btn-primary" onClick={() => navigate(isRentalPayment ? '/dashboard' : '/checkout')}>
                {t(isRentalPayment ? 'View rental request' : 'Return to Checkout')}
              </button>
            </div>
          )}

          {status === 'timeout' && (
            <div className="error-alert">
              <p>{error}</p>
              <button className="btn-primary" onClick={() => navigate(sessionStorage.getItem('pendingRentalBookingId') ? '/dashboard' : '/orders')}>
                {t(sessionStorage.getItem('pendingRentalBookingId') ? 'View rental request' : 'View Orders')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
