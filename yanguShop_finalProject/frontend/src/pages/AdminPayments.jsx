/*
This page lets admins review payment records.
AI contribution: 60%; Personal effort: 40%.
I used AI to separate payment records from order progress.
A paid order and a successful payment are related, but not the same thing.
*/

import React, { useState, useEffect } from 'react';
import useAuth from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { fetchAllPages } from '../services/admin.service';
import { formatTotals, formatMoney, sumByCurrency } from '../utils/money';
import { errorMessage } from '../context/ToastContext';
import { ErrorAlert, Modal } from '../components/ui';
import './AdminPayments.css';
import { useTranslation } from '../hooks/useTranslation';
import { CreditCard, Eye, Smartphone } from 'lucide-react';

export default function AdminPayments() {
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all'); // all, completed, pending, failed
  const [searchTerm, setSearchTerm] = useState('');
  const [viewType, setViewType] = useState('table'); // table or analytics

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    if (user.role !== 'admin') { navigate('/dashboard'); return; }
    fetchPayments();
  }, [user, navigate]);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchAllPages('/payments', 'payments');
      // The API uses initiated/paid; this screen groups them as pending/completed.
      const STATUS_LABEL = { paid: 'completed', initiated: 'pending' };
      setPayments(data.map((p) => ({ ...p, status: STATUS_LABEL[p.status] || p.status })));
    } catch (err) {
      setError(errorMessage(err, t('Could not load payments.')));
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredPayments = payments
    .filter(p => {
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      if (searchTerm) {
        const search = searchTerm.toLowerCase();
        const orderId = typeof p.order === 'object' ? p.order?._id : p.order;
        const customer = typeof p.user === 'object' ? `${p.user?.name || ''} ${p.user?.email || ''}` : p.user;
        return (
          (p._id || '').toLowerCase().includes(search) ||
          String(orderId || '').toLowerCase().includes(search) ||
          (p.method || '').toLowerCase().includes(search) ||
          String(customer || '').toLowerCase().includes(search)
        );
      }
      return true;
    });

  const stats = {
    total: payments.length,
    completed: payments.filter(p => p.status === 'completed').length,
    pending: payments.filter(p => p.status === 'pending').length,
    failed: payments.filter(p => p.status === 'failed').length,
    // Amounts are kept per currency (CDF and USD are never added together).
    totalAmount: sumByCurrency(payments.map((p) => ({ amount: p.amount || 0, currency: p.currency }))),
    completedAmount: sumByCurrency(payments.filter((p) => p.status === 'completed').map((p) => ({ amount: p.amount || 0, currency: p.currency }))),
    pendingAmount: sumByCurrency(payments.filter((p) => p.status === 'pending').map((p) => ({ amount: p.amount || 0, currency: p.currency }))),
  };

  const successRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : 0;

  if (loading) return <div className="apay-loading">{t('Loading payments…')}</div>;

  return (
    <div className="apay-page">
      {/* ── Header ── */}
      <div className="apay-topbar">
        <div>
          <h1 className="apay-title">{t('Payments')}</h1>
          <p className="apay-subtitle">{t('Track all transactions and payment statuses')}</p>
        </div>
      </div>

      <ErrorAlert message={error} onRetry={fetchPayments} />

      {/* ── Stats Cards ── */}
      <div className="apay-stats-grid">
        <div className="apay-stat-card">
          <div className="apay-stat-label">{t('Total Transactions')}</div>
          <div className="apay-stat-value">{stats.total}</div>
          <div className="apay-stat-amount">{formatTotals(stats.totalAmount)}</div>
        </div>
        <div className="apay-stat-card apay-stat-success">
          <div className="apay-stat-label">{t('Completed')}</div>
          <div className="apay-stat-value">{stats.completed}</div>
          <div className="apay-stat-amount">{formatTotals(stats.completedAmount)}</div>
        </div>
        <div className="apay-stat-card apay-stat-warning">
          <div className="apay-stat-label">{t('Pending')}</div>
          <div className="apay-stat-value">{stats.pending}</div>
        </div>
        <div className="apay-stat-card apay-stat-danger">
          <div className="apay-stat-label">{t('Failed')}</div>
          <div className="apay-stat-value">{stats.failed}</div>
        </div>
        <div className="apay-stat-card">
          <div className="apay-stat-label">{t('Success Rate')}</div>
          <div className="apay-stat-value">{successRate}%</div>
        </div>
      </div>

      {/* ── Controls ── */}
      <div className="apay-controls">
        <div className="apay-control-group">
          <input
            type="text"
            className="apay-search-input"
            placeholder={t('Search by payment ID, order ID, or method…')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="apay-filter-buttons">
          {['all', 'completed', 'pending', 'failed'].map((status) => (
            <button
              key={status}
              className={`apay-filter-btn ${filterStatus === status ? 'active' : ''}`}
              onClick={() => setFilterStatus(status)}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
              <span className="apay-filter-count">
                {status === 'all' ? stats.total : stats[status]}
              </span>
            </button>
          ))}
        </div>

        <div className="apay-view-toggle">
          <button
            className={`apay-view-btn ${viewType === 'table' ? 'active' : ''}`}
            onClick={() => setViewType('table')}
          >
            {t('Table')}
          </button>
          <button
            className={`apay-view-btn ${viewType === 'analytics' ? 'active' : ''}`}
            onClick={() => setViewType('analytics')}
          >
            {t('Analytics')}
          </button>
        </div>
      </div>

      {/* ── Payments Table ── */}
      {viewType === 'table' && (
        <div className="apay-table-wrap">
          <table className="apay-table">
            <thead>
              <tr>
                <th>{t('Payment ID')}</th>
                <th>{t('Order ID')}</th>
                <th>{t('Amount')}</th>
                <th>{t('Method')}</th>
                <th>{t('Status')}</th>
                <th>{t('Date')}</th>
                <th>{t('Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.length > 0 ? (
                filteredPayments.map((payment) => (
                  <tr key={payment._id} className={`apay-row-${payment.status}`}>
                    <td className="apay-td-id">{payment._id?.slice(-8) || 'N/A'}</td>
                    <td className="apay-td-order">{String(typeof payment.order === 'object' ? payment.order?._id || '' : payment.order || '').slice(-8) || 'N/A'}</td>
                    <td className="apay-td-amount">{formatMoney(payment.amount || 0, payment.currency)}</td>
                    <td className="apay-td-method">
                      <span className="apay-method-badge">
                        {payment.method === 'card' ? <CreditCard size={14} aria-hidden="true" /> : <Smartphone size={14} aria-hidden="true" />}
                        {(payment.method || 'Unknown').toUpperCase()}
                      </span>
                    </td>
                    <td className="apay-td-status">
                      <span className={`apay-status-badge apay-status-${payment.status}`}>
                        {payment.status?.charAt(0).toUpperCase() + payment.status?.slice(1) || t('Unknown')}
                      </span>
                    </td>
                    <td className="apay-td-date">
                      {payment.createdAt ? new Date(payment.createdAt).toLocaleDateString(locale, { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : 'N/A'}
                    </td>
                    <td className="apay-td-actions">
                      <button
                        type="button"
                        className="apay-btn apay-btn-sm apay-btn-view"
                        title={t('View Details')}
                        onClick={() => setSelectedPayment(payment)}
                      >
                        <Eye size={16} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="apay-no-data">{t('No payments found')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Analytics View ── */}
      {viewType === 'analytics' && (
        <div className="apay-analytics">
          <div className="apay-analytics-grid">
            {/* Payment Methods Breakdown */}
            <div className="apay-analytics-card">
              <h3>{t('Payment Methods')}</h3>
              <div className="apay-chart">
                {['card', 'mtn', 'airtel', 'mobile'].map((method) => {
                  const count = payments.filter(p => (p.method || '').toLowerCase().includes(method)).length;
                  const percentage = stats.total > 0 ? ((count / stats.total) * 100).toFixed(1) : 0;
                  return (
                    <div key={method} className="apay-chart-item">
                      <div className="apay-chart-label">
                        <span>{method === 'card' ? t('Card') : t('Mobile')}</span>
                        <span className="apay-chart-value">{count} ({percentage}%)</span>
                      </div>
                      <div className="apay-chart-bar">
                        <div className="apay-chart-fill" style={{ width: `${percentage}%` }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Status Distribution */}
            <div className="apay-analytics-card">
              <h3>{t('Status Distribution')}</h3>
              <div className="apay-chart">
                {[
                  { status: 'completed', label: 'Completed', color: '#226b20' },
                  { status: 'pending', label: 'Pending', color: '#ef8121' },
                  { status: 'failed', label: 'Failed', color: '#b42318' },
                ].map((item) => {
                  const count = stats[item.status];
                  const percentage = stats.total > 0 ? ((count / stats.total) * 100).toFixed(1) : 0;
                  return (
                    <div key={item.status} className="apay-chart-item">
                      <div className="apay-chart-label">
                        <span style={{ color: item.color }}>● {t(item.label)}</span>
                        <span className="apay-chart-value">{count} ({percentage}%)</span>
                      </div>
                      <div className="apay-chart-bar">
                        <div className="apay-chart-fill" style={{ width: `${percentage}%`, backgroundColor: item.color }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Daily Revenue */}
            <div className="apay-analytics-card apay-analytics-full">
              <h3>{t('Recent Payments')}</h3>
              <div className="apay-recent-list">
                {payments.slice(0, 10).map((payment) => (
                  <div key={payment._id} className="apay-recent-item">
                    <div className="apay-recent-info">
                      <div className="apay-recent-main">
                        <span className="apay-recent-id">#{payment._id?.slice(-6)}</span>
                        <span className="apay-recent-method">
                          {payment.method === 'card' ? t('Card') : t('Mobile Money')}
                        </span>
                      </div>
                      <div className="apay-recent-date">
                        {payment.createdAt ? new Date(payment.createdAt).toLocaleDateString() : 'N/A'}
                      </div>
                    </div>
                    <div className="apay-recent-amount">{formatMoney(payment.amount || 0, payment.currency)}</div>
                    <span className={`apay-status-badge apay-status-${payment.status} apay-status-small`}>
                      {payment.status?.charAt(0).toUpperCase() + payment.status?.slice(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Summary ── */}
      <div className="apay-summary">
        <div className="apay-summary-item">
          <span className="apay-summary-label">{t('Total Payments Processed:')}</span>
          <span className="apay-summary-value">{formatTotals(stats.completedAmount)}</span>
        </div>
        <div className="apay-summary-item">
          <span className="apay-summary-label">{t('Pending Amount:')}</span>
          <span className="apay-summary-value apay-summary-warning">
            {formatTotals(stats.pendingAmount)}
          </span>
        </div>
        <div className="apay-summary-item">
          <span className="apay-summary-label">{t('Failed Requests:')}</span>
          <span className="apay-summary-value apay-summary-danger">{stats.failed}</span>
        </div>
      </div>

      <Modal
        open={Boolean(selectedPayment)}
        title={t('Payment details')}
        onClose={() => setSelectedPayment(null)}
      >
        {selectedPayment && (
          <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '10px 16px', margin: 0 }}>
            <dt>{t('Payment ID')}</dt><dd>{selectedPayment._id}</dd>
            <dt>{t('Order ID')}</dt>
            <dd>{typeof selectedPayment.order === 'object' ? selectedPayment.order?._id || 'N/A' : selectedPayment.order || 'N/A'}</dd>
            <dt>{t('Customer')}</dt>
            <dd>{typeof selectedPayment.user === 'object' ? selectedPayment.user?.name || selectedPayment.user?.email || 'N/A' : selectedPayment.user || 'N/A'}</dd>
            <dt>{t('Amount')}</dt><dd>{formatMoney(selectedPayment.amount || 0, selectedPayment.currency)}</dd>
            <dt>{t('Method')}</dt><dd>{selectedPayment.method || 'N/A'}</dd>
            <dt>{t('Provider')}</dt><dd>{selectedPayment.provider || 'N/A'}</dd>
            <dt>{t('Provider reference')}</dt><dd>{selectedPayment.providerRef || 'N/A'}</dd>
            <dt>{t('Status')}</dt><dd>{selectedPayment.status || 'N/A'}</dd>
          </dl>
        )}
      </Modal>
    </div>
  );
}