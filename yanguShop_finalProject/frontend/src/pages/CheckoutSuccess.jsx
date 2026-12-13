/*
This page confirms completed orders and shows the receipt.
AI contribution: 49%; Personal effort: 51%.
AI suggestions helped me keep the order receipt compact and printable.
A useful receipt puts the items, prices, and total first.
*/

import React, { useContext, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import orderService from '../services/order.service';
import './CheckoutSuccess.css';
import { formatCurrency } from '../utils/formatCurrency';
import { useTranslation } from '../hooks/useTranslation';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '../components/ui';
import logo from '../assets/logo.svg';

export default function CheckoutSuccess() {
  const { t } = useTranslation();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { clear } = useContext(CartContext);
  const [order, setOrder] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const orderId = location.state?.orderId;

  const copyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(String(order._id));
      notify(t('Order ID copied to clipboard'), 'success');
    } catch (e) {
      notify(t('Could not copy Order ID'), 'error');
    }
  };

  const printReceipt = () => {
    window.print();
  };

  useEffect(() => {
    const fetchOrder = async () => {
      if (!orderId) {
        navigate('/');
        return;
      }

      try {
        const existingOrder = await orderService.getOrder(orderId);
        setOrder(existingOrder);
        clear();
      } catch (err) {
        setError(err.response?.data?.message || err.message || t('Could not load your order.'));
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [orderId, navigate, clear]);

  if (loading) {
    return (
      <div className="success-page">
        <div className="success-container">
          <div className="spinner"></div>
          <p>{t('Completing your order...')}</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="success-page">
        <div className="success-container">
          <div className="error-card">
            <div className="error-icon"><AlertTriangle size={40} aria-hidden="true" /></div>
            <h2>{t('Something went wrong')}</h2>
            <p>{error || t('We couldn\'t load your order. Please try again.')}</p>
            <button onClick={() => navigate('/checkout')} className="btn-retry">
              {t('Go Back to Checkout')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="success-page">
      <div className="success-container">
        <div className="success-card">
          <div className="success-icon"><CheckCircle2 size={40} aria-hidden="true" /></div>
          <h1>{t('Payment Successful!')}</h1>
          <p className="success-message">{t('Thank you for your purchase')}</p>

          <div className="order-confirmation">
            <div className="receipt-brand">
              <img src={logo} alt={t('YanguShop')} />
            </div>
            <div className="confirmation-grid">
              <div className="confirmation-section">
                <h3>{t('Order Details')}</h3>
                <div className="detail-item">
                  <span className="label">{t('Order ID:')}</span>
                  <span className="value monospace">{order._id}</span>
                </div>
                <div className="detail-item">
                  <span className="label">{t('Placed:')}</span>
                  <span className="value">{order.createdAt ? new Date(order.createdAt).toLocaleString() : '—'}</span>
                </div>
                <div className="detail-item">
                  <span className="label">{t('Order status')}</span>
                  <StatusBadge status={order.status || 'pending'} />
                </div>
                <div className="detail-item">
                  <span className="label">{t('Payment status')}</span>
                  <StatusBadge status={order.paymentStatus || 'pending'} />
                </div>
              </div>

              <div className="confirmation-section items-section">
                <h3>{t('Items')}</h3>
                <ul className="items-list">
                  {(order.items || []).map((it, i) => {
                    const prod = it.product || it;
                    const name = it.name || prod?.name || prod?.title || prod?.label || `Item ${i + 1}`;
                    const qty = it.qty || it.quantity || prod?.qty || 1;
                    const price = it.price || prod?.price || '';
                    const currency = it.currency || order.currency || 'USD';
                    const lineTotal = price === '' ? null : Number(price) * qty;
                    return (
                      <li key={i} className="item-row">
                        <div className="item-meta">
                          <div className="item-name">{name}</div>
                          <div className="item-qty">{t('Qty:')} {qty}{price ? ` · ${formatCurrency(price, currency)}` : ''}</div>
                        </div>
                        {lineTotal !== null && <strong className="item-total">{formatCurrency(lineTotal, currency)}</strong>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <div className="receipt-total">
              <span>{t('Total:')}</span>
              <strong>{formatCurrency(order.total, order.currency || 'USD')}</strong>
            </div>
          </div>

          <div className="success-actions">
            <div className="primary-actions">
              <button onClick={() => navigate('/dashboard')} className="btn-primary">
                {t('View Order Details')}
              </button>
              <button onClick={() => navigate('/')} className="btn-secondary">
                {t('Continue Shopping')}
              </button>
            </div>

            <div className="utility-actions">
              <button onClick={copyOrderId} className="btn-ghost">{t('Copy Order ID')}</button>
              <button onClick={printReceipt} className="btn-ghost">{t('Print Receipt')}</button>
            </div>
          </div>

          <p className="support-text">
            {t('Need help?')} <a href="mailto:support@yangushop.com">{t('Contact our support team')}</a>
          </p>
        </div>
      </div>
    </div>
  );
}
