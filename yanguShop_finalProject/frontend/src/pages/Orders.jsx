/*
This page shows a customer's order history.
AI contribution: 66%; Personal effort: 34%.
AI helped me present past purchases with their current status.
Order history is easier to use when totals and progress are clear.
*/

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Eye } from 'lucide-react';
import orderService from '../services/order.service';
import { resolveImageUrl } from '../services/product.service';
import { formatMoney } from '../utils/money';
import { useTranslation } from '../hooks/useTranslation';
import OrderTotals from '../components/common/OrderTotals';
import { errorMessage } from '../context/ToastContext';
import { Card, EmptyState, ErrorAlert, Modal, PageHeader, SkeletonRows, StatusBadge } from '../components/ui';

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function Orders() {
  const { t, locale } = useTranslation();
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await orderService.getUserOrders());
    } catch (err) {
      setError(errorMessage(err, t('Could not load your orders.')));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') return orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  return (
    <div>
      <PageHeader title={t('My orders')} subtitle={t('Follow your orders from confirmation to delivery.')} />

      <Card bodyClassName={null}>
        <div className="ys-tabs" role="tablist">
          {[['all', 'All'], ['active', 'In progress'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={filter === key} className={`ys-tab${filter === key ? ' active' : ''}`} onClick={() => setFilter(key)}>{t(label)}</button>
          ))}
        </div>
        <div style={{ padding: error ? 16 : 0 }}><ErrorAlert message={error} onRetry={load} /></div>
        {loading ? <SkeletonRows rows={5} /> : visible.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={orders.length ? t('No orders in this view') : t('You have not placed any orders yet')}
            message={orders.length ? t('Choose another tab to see your other orders.') : t('Browse the shop and your orders will show up here.')}
            action={!orders.length && <Link to="/shop" className="ys-btn ys-btn-primary">{t('Start shopping')}</Link>}
          />
        ) : (
          <div className="ys-table-wrap">
            <table className="ys-table responsive">
              <thead><tr><th>{t('Order')}</th><th>{t('Placed')}</th><th>{t('Status')}</th><th>{t('Payment')}</th><th className="num">{t('Total')}</th><th className="actions"><span className="ys-sr-only">{t('Details')}</span></th></tr></thead>
              <tbody>
                {visible.map((o) => (
                  <tr key={o._id}>
                    <td className="ys-td-main">
                      <p className="ys-cell-title">#{o.orderNumber || o._id.slice(-8).toUpperCase()}</p>
                      <p className="ys-cell-sub">{(o.items || []).map((i) => i.name).filter(Boolean).slice(0, 2).join(', ')}{(o.items || []).length > 2 ? t(' +{value} more', { value: o.items.length - 2 }) : ''}</p>
                    </td>
                    <td data-label={t('Placed')}>{fmtDate(o.createdAt)}</td>
                    <td data-label={t('Status')}><StatusBadge status={o.status} /></td>
                    <td data-label={t('Payment')}><StatusBadge status={o.paymentStatus || 'pending'} /></td>
                    <td data-label={t('Total')} className="num"><strong>{formatMoney(o.total, o.currency)}</strong></td>
                    <td className="actions"><button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => setSelected(o)}><Eye size={14} /> {t('Details')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(selected)} size="lg" title={selected ? t('Order #{value}', { value: selected.orderNumber || selected._id.slice(-8).toUpperCase() }) : ''} onClose={() => setSelected(null)}>
        {selected && (
          <div style={{ display: 'grid', gap: 20 }}>
            {selected.status !== 'cancelled' ? (
              <ol className="ord-steps" aria-label={t('Order progress')}>
                {STEPS.map((step, i) => {
                  const current = Math.max(0, STEPS.indexOf(selected.status));
                  return <li key={step} className={i <= current ? 'done' : ''}><span>{i + 1}</span>{step}</li>;
                })}
              </ol>
            ) : <div className="ys-alert ys-alert-error">{t('This order was cancelled.')}</div>}
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
              {(selected.items || []).map((item, i) => {
                const qty = item.qty || item.quantity || 1;
                return (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {item.image ? <img className="ys-thumb" src={resolveImageUrl(item.image)} alt="" loading="lazy" /> : <span className="ys-thumb" />}
                    <div style={{ flex: 1, minWidth: 0 }}><p className="ys-cell-title">{item.name}</p><p className="ys-cell-sub">{qty} × {formatMoney(item.price, item.currency || selected.currency)}</p></div>
                    <strong>{formatMoney((item.price || 0) * qty, item.currency || selected.currency)}</strong>
                  </li>
                );
              })}
            </ul>
            <OrderTotals order={selected} showItems={false} />
          </div>
        )}
      </Modal>
    </div>
  );
}
