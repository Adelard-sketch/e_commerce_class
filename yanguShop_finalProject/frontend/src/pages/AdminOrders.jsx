/*
This page lets admins inspect and update customer orders.
AI contribution: 73%; Personal effort: 27%.
AI helped me make order updates easier to review.
Order status should tell staff exactly what needs attention.
*/

import React, { useCallback, useEffect, useState } from 'react';
import { Search, ShoppingBag, Eye } from 'lucide-react';
import { getAllOrders, getOrderStats, updateOrderStatus } from '../services/admin.service';
import { formatMoney } from '../utils/money';
import { intlLocale } from '../i18n/config';
import { ExchangeRateNote } from '../components/common/OrderTotals';
import useDebounce from '../hooks/useDebounce';
import { errorMessage, useToast } from '../context/ToastContext';
import {
  Card, ConfirmDialog, EmptyState, ErrorAlert, Modal, PageHeader, Pagination, SearchInput, SkeletonRows, StatusBadge,
} from '../components/ui';
import { useTranslation } from '../hooks/useTranslation';

const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const NEXT_STATUSES = ['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const LIMIT = 20;

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const addressText = (a) => {
  if (!a) return '—';
  if (typeof a === 'string') return a;
  return [a.address || a.street, a.city, a.country].filter(Boolean).join(', ') || '—';
};

export default function AdminOrders() {
  const { t } = useTranslation();
  const { notify } = useToast();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: LIMIT });
  const [counts, setCounts] = useState({});
  const [status, setStatus] = useState('all');
  const [payment, setPayment] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [nextStatus, setNextStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const debouncedSearch = useDebounce(search);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: LIMIT };
      if (status !== 'all') params.status = status;
      if (payment) params.paymentStatus = payment;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const res = await getAllOrders(params);
      setOrders(res.data?.orders || []);
      setPagination(res.data?.pagination || { page: 1, pages: 1, total: 0, limit: LIMIT });
    } catch (err) {
      setError(errorMessage(err, t('Could not load orders.')));
    } finally {
      setLoading(false);
    }
  }, [page, status, payment, debouncedSearch]);

  const loadCounts = useCallback(async () => {
    try {
      const res = await getOrderStats();
      const map = { all: res.data?.totalOrders || 0 };
      (res.data?.byStatus || []).forEach((row) => { map[row.status] = Number(row.count) || 0; });
      setCounts(map);
    } catch { /* counts are optional */ }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadCounts(); }, [loadCounts]);
  useEffect(() => { setPage(1); }, [status, payment, debouncedSearch]);

  const openOrder = (order) => { setSelected(order); setNextStatus(order.status); };

  const saveStatus = async () => {
    setSaving(true);
    try {
      const res = await updateOrderStatus(selected._id, nextStatus);
      const updated = res.data;
      setOrders((list) => list.map((o) => (o._id === updated._id ? { ...o, ...updated } : o)));
      notify(t('Order {value} marked as {status}.', { value: updated.orderNumber || '', status: updated.status }), 'success');
      setSelected(null);
      setConfirmCancel(false);
      loadCounts();
    } catch (err) {
      notify(errorMessage(err, t('Could not update the order.')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const onSave = () => (nextStatus === 'cancelled' ? setConfirmCancel(true) : saveStatus());

  return (
    <div>
      <PageHeader title={t('Orders')} subtitle={t('Track, update and fulfil customer orders.')} />

      <Card bodyClassName={null}>
        <div className="ys-tabs" role="tablist" aria-label={t('Filter by status')}>
          {['all', ...STATUSES].map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={status === s}
              className={`ys-tab${status === s ? ' active' : ''}`}
              onClick={() => setStatus(s)}
            >
              {s === 'all' ? t('All') : s[0].toUpperCase() + s.slice(1)}
              {counts[s] != null && <span className="ys-muted"> ({counts[s]})</span>}
            </button>
          ))}
        </div>
        <div className="ys-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder={t('Search order number, customer name or email')} icon={Search} />
          <select className="ys-select" value={payment} onChange={(e) => setPayment(e.target.value)} aria-label={t('Payment status')}>
            <option value="">{t('All payments')}</option>
            <option value="paid">{t('Paid')}</option>
            <option value="pending">{t('Payment pending')}</option>
            <option value="failed">{t('Failed')}</option>
            <option value="refunded">{t('Refunded')}</option>
          </select>
        </div>

        <div style={{ padding: error ? 16 : 0 }}><ErrorAlert message={error} onRetry={load} /></div>

        {loading ? <SkeletonRows rows={6} /> : orders.length === 0 ? (
          <EmptyState icon={ShoppingBag} title={t('No orders found')} message={search || status !== 'all' || payment ? t('Try a different search or filter.') : t('Orders will appear here as soon as customers check out.')} />
        ) : (
          <div className="ys-table-wrap">
            <table className="ys-table responsive">
              <thead>
                <tr><th>{t('Order')}</th><th>{t('Customer')}</th><th>{t('Date')}</th><th>{t('Status')}</th><th>{t('Payment')}</th><th className="num">{t('Total')}</th><th className="actions"><span className="ys-sr-only">{t('Actions')}</span></th></tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td className="ys-td-main">
                      <p className="ys-cell-title">#{order.orderNumber || order._id.slice(-8).toUpperCase()}</p>
                      <p className="ys-cell-sub">{t('{count} items', { count: (order.items || []).length })}</p>
                    </td>
                    <td data-label={t('Customer')}>
                      <span>{order.user?.name || t('Customer')}</span>
                      <p className="ys-cell-sub">{order.user?.email || ''}</p>
                    </td>
                    <td data-label={t('Date')}>{fmtDate(order.createdAt)}</td>
                    <td data-label={t('Status')}><StatusBadge status={order.status} /></td>
                    <td data-label={t('Payment')}><StatusBadge status={order.paymentStatus || 'pending'} /></td>
                    <td data-label={t('Total')} className="num"><strong>{formatMoney(order.total, order.currency)}</strong></td>
                    <td className="actions">
                      <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => openOrder(order)}>
                        <Eye size={14} /> {t('View')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pagination} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(selected)}
        size="lg"
        title={selected ? t('Order #{value}', { value: selected.orderNumber || selected._id.slice(-8).toUpperCase() }) : ''}
        onClose={() => setSelected(null)}
        footer={selected && (
          <>
            <select className="ys-select" style={{ width: 'auto', marginRight: 'auto' }} value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} aria-label={t('New status')} disabled={selected.status === 'cancelled'}>
              {!NEXT_STATUSES.includes(selected.status) && <option value={selected.status}>{t('{status} (current)', { status: selected.status })}</option>}
              {NEXT_STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </select>
            <button type="button" className="ys-btn ys-btn-secondary" onClick={() => setSelected(null)}>{t('Close')}</button>
            <button type="button" className="ys-btn ys-btn-primary" onClick={onSave} disabled={saving || !nextStatus || nextStatus === selected.status}>
              {saving ? t('Saving…') : t('Update status')}
            </button>
          </>
        )}
      >
        {selected && (
          <div style={{ display: 'grid', gap: 20 }}>
            <div className="ys-grid-halves" style={{ gap: 16 }}>
              <dl className="adm-dl">
                <dt>{t('Customer')}</dt><dd>{selected.user?.name || selected.shippingAddress?.name || '—'}</dd>
                <dt>{t('Email')}</dt><dd>{selected.user?.email || selected.shippingAddress?.email || '—'}</dd>
                <dt>{t('Phone')}</dt><dd>{selected.shippingAddress?.phone || '—'}</dd>
                <dt>{t('Deliver to')}</dt><dd>{addressText(selected.shippingAddress)}</dd>
              </dl>
              <dl className="adm-dl">
                <dt>{t('Placed')}</dt><dd>{fmtDate(selected.createdAt)}</dd>
                <dt>{t('Status')}</dt><dd><StatusBadge status={selected.status} /></dd>
                <dt>{t('Payment')}</dt><dd><StatusBadge status={selected.paymentStatus || 'pending'} /></dd>
                <dt>{t('Method')}</dt><dd>{selected.paymentMethod?.type || '—'}</dd>
              </dl>
            </div>
            <div className="ys-card" style={{ boxShadow: 'none' }}>
              <table className="ys-table">
                <thead><tr><th>{t('Item')}</th><th className="num">{t('Qty')}</th><th className="num">{t('Price')}</th><th className="num">{t('Subtotal')}</th></tr></thead>
                <tbody>
                  {(selected.items || []).map((item, i) => {
                    const qty = item.qty || item.quantity || 1;
                    const price = item.price || item.product?.price || 0;
                    return (
                      <tr key={i}>
                        <td>{item.name || item.product?.name}</td>
                        <td className="num">{qty}</td>
                        <td className="num">{formatMoney(price, item.currency || selected.currency)}</td>
                        <td className="num">{formatMoney(price * qty, item.currency || selected.currency)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <ul className="adm-summary" style={{ borderTop: '1px solid var(--border)' }}>
                <li><span>{t('Subtotal')}</span><span>{formatMoney(selected.subtotal, selected.currency)}</span></li>
                {Number(selected.discount) > 0 && <li><span>{t('Discount')}{selected.promoCode ? ` (${selected.promoCode})` : ''}</span><span>-{formatMoney(selected.discount, selected.currency)}</span></li>}
                <li><span>{t('Delivery')}</span><span>{Number(selected.shipping) > 0 ? formatMoney(selected.shipping, selected.currency) : t('Free')}</span></li>
                <li className="strong"><span>{t('Total ({currency})', { currency: selected.currency })}</span><span>{formatMoney(selected.total, selected.currency)}</span></li>
              </ul>
              <div style={{ padding: '0 20px 12px' }}><ExchangeRateNote order={selected} /></div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmCancel}
        title={t('Cancel this order?')}
        message={t('Cancelling returns the items to stock. A cancelled order cannot be reopened.')}
        confirmLabel={t('Cancel order')}
        busy={saving}
        onConfirm={saveStatus}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
