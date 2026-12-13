/*
This page summarizes shop activity for administrators.
AI contribution: 86%; Personal effort: 14%.
With AI, I shaped shop totals into useful admin summaries.
A dashboard is strongest when every number helps guide a decision.
*/

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Wallet, ShoppingBag, Package, Building2, Users, AlertTriangle, MessageSquare, Plus, ArrowRight, MapPin, Coins,
} from 'lucide-react';
import useAuth from '../hooks/useAuth';
import { getDashboardData } from '../services/admin.service';
import { formatMoney, formatRate, rateSourceLabel } from '../utils/money';
import { useTranslation } from '../hooks/useTranslation';
import { Card, ErrorAlert, PageHeader, SkeletonRows, StatCard, StatusBadge } from '../components/ui';
import { errorMessage } from '../context/ToastContext';
import './AdminDashboard.css';

const NAVY = '#053262';
const ORANGE = '#ef8121';
const tooltipStyle = { borderRadius: 8, border: '1px solid #e2e6eb', fontSize: 12 };

export default function AdminDashboard() {
  const { t, lang, locale } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chartCurrency, setChartCurrency] = useState('USD');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getDashboardData());
    } catch (err) {
      setError(errorMessage(err, t('Could not load the dashboard.')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const money = (value, code = chartCurrency, compact = false) => formatMoney(value, code, { lang, compact });
  const stats = data?.stats || {};
  const currencies = data?.currencies || ['CDF', 'USD'];
  const revenue = data?.revenueByCurrency || {};
  const apartmentCommissions = data?.apartmentCommissionsByCurrency || {};
  const apartmentCommissionText = currencies.filter((c) => apartmentCommissions[c]).map((c) => money(apartmentCommissions[c], c)).join(' + ') || money(0, 'USD');
  const trends = data?.trends || { months: [], salesByCurrency: {}, orders: [] };
  const chartData = (trends.months || []).map((month, i) => ({
    month,
    sales: Number(trends.salesByCurrency?.[chartCurrency]?.[i]) || 0,
    orders: Number(trends.orders?.[i]) || 0,
  }));
  const rate = data?.exchangeRate;
  const plural = (n, one, many) => (n === 1 ? t(one, { count: n }) : t(many, { count: n }));
  const attention = [
    stats.openChats > 0 && { to: '/admin/chats', label: plural(stats.openChats, '1 customer conversation is waiting for a reply', '{count} customer conversations are waiting for a reply'), icon: MessageSquare },
    stats.pendingOrders > 0 && { to: '/admin/orders', label: plural(stats.pendingOrders, '1 order is waiting to be processed', '{count} orders are waiting to be processed'), icon: ShoppingBag },
    stats.productsWithoutCity > 0 && { to: '/admin/products?location=none', label: plural(stats.productsWithoutCity, '1 product has no city assigned', '{count} products have no city assigned'), icon: MapPin },
    stats.pricesToReview > 0 && { to: '/admin/currency', label: plural(stats.pricesToReview, '1 converted price needs review', '{count} converted prices need review'), icon: Coins },
    rate && !rate.fresh && { to: '/admin/currency', label: t('The USD/CDF exchange rate is out of date'), icon: AlertTriangle },
    stats.outOfStockProducts > 0 && { to: '/admin/products', label: plural(stats.outOfStockProducts, '1 product is out of stock', '{count} products are out of stock'), icon: AlertTriangle },
    stats.lowStockProducts > 0 && { to: '/admin/products', label: plural(stats.lowStockProducts, '1 product is running low', '{count} products are running low'), icon: Package },
    stats.newInquiries > 0 && { to: '/admin/apartments', label: plural(stats.newInquiries, '1 new apartment inquiry', '{count} new apartment inquiries'), icon: MessageSquare },
    stats.pendingRentalRequests > 0 && { to: '/admin/rentals', label: plural(stats.pendingRentalRequests, '1 rental request needs review', '{count} rental requests need review'), icon: Building2 },
    stats.pendingAgents > 0 && { to: '/admin/agents', label: plural(stats.pendingAgents, '1 agent application to review', '{count} agent applications to review'), icon: Users },
  ].filter(Boolean);
  const revenueText = currencies.filter((c) => revenue[c]?.revenue).map((c) => money(revenue[c].revenue, c)).join(' + ') || money(0, 'USD');
  const paidOrders = currencies.reduce((n, c) => n + (revenue[c]?.orders || 0), 0);
  const last = data?.lastMonthTotals?.[chartCurrency] || {};

  const CurrencyTabs = (
    <div className="ys-seg" role="group" aria-label={t('Currency')}>
      {currencies.map((c) => (
        <button key={c} type="button" className={chartCurrency === c ? 'active' : ''} aria-pressed={chartCurrency === c} onClick={() => setChartCurrency(c)}>{c}</button>
      ))}
    </div>
  );

  return (
    <div className="adm-dash">
      <PageHeader
        title={user?.name ? t('Welcome back, {name}', { name: user.name.split(' ')[0] }) : t('Welcome back')}
        subtitle={t('Here is how the store and apartment listings are doing.')}
        actions={(
          <>
            <Link to="/admin/apartments?new=1" className="ys-btn ys-btn-secondary"><Plus size={16} /> {t('Add apartment')}</Link>
            <Link to="/admin/products/new" className="ys-btn ys-btn-primary"><Plus size={16} /> {t('Add product')}</Link>
          </>
        )}
      />

      <ErrorAlert message={error} onRetry={load} />

      <div className="ys-stats">
        <StatCard icon={Wallet} label={t('Revenue (paid)')} value={loading ? '…' : revenueText} hint={t('{count} paid orders · CDF and USD kept separate', { count: paidOrders })} />
        <StatCard icon={Wallet} tone="purple" label={t('Apartment commissions')} value={loading ? '…' : apartmentCommissionText} hint={t('5% retained from paid rentals')} />
        <StatCard icon={ShoppingBag} tone="orange" label={t('Orders')} value={loading ? '…' : (stats.totalOrders || 0)} hint={t('{pending} pending · {done} delivered', { pending: stats.pendingOrders || 0, done: stats.completedOrders || 0 })} />
        <StatCard icon={Package} tone="purple" label={t('Products')} value={loading ? '…' : (stats.totalProducts || 0)} hint={t('{active} active · {out} out of stock', { active: stats.activeProducts || 0, out: stats.outOfStockProducts || 0 })} />
        <StatCard icon={Building2} tone="green" label={t('Apartments')} value={loading ? '…' : (stats.totalApartments || 0)} hint={t('{listed} listed · {rented} rented', { listed: stats.activeApartments || 0, rented: stats.rentedApartments || 0 })} />
      </div>

      {rate?.rate && (
        <p className="ys-rate-note" style={{ margin: '-8px 0 16px' }}>
          {t('Exchange rate: 1 USD = {rate} CDF ({source}, updated {time}).', {
            rate: formatRate(rate.rate, { lang }),
            source: rateSourceLabel(rate.source, t),
            time: rate.fetchedAt ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(rate.fetchedAt)) : '—',
          })}{' '}<Link to="/admin/currency" className="ys-link">{t('Manage')}</Link>
        </p>
      )}

      <div className="ys-grid-2" style={{ marginBottom: 20 }}>
        <Card title={t('Sales')} subtitle={t('Paid sales in {code}, last six months', { code: chartCurrency })} actions={CurrencyTabs}>
          {loading ? <SkeletonRows rows={1} height={240} /> : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eef1f4" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickFormatter={(v) => money(v, chartCurrency, true)} tickLine={false} axisLine={false} fontSize={12} width={80} />
                  <Tooltip formatter={(v) => [money(v), t('Sales')]} contentStyle={tooltipStyle} cursor={{ fill: '#eef3f8' }} />
                  <Bar dataKey="sales" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title={t('Needs attention')} subtitle={t('Things waiting for an admin')} bodyClassName={null}>
          {loading ? <SkeletonRows rows={3} /> : attention.length === 0 ? (
            <p className="ys-muted" style={{ padding: 20, margin: 0, fontSize: 14 }}>{t('All caught up. Nothing needs your attention right now.')}</p>
          ) : (
            <ul className="adm-attention">
              {attention.map(({ to, label, icon: Icon }) => (
                <li key={label}>
                  <Link to={to}>
                    <span className="adm-attention-icon"><Icon size={16} /></span>
                    <span>{label}</span>
                    <ArrowRight size={16} className="adm-attention-arrow" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="ys-grid-2" style={{ marginBottom: 20 }}>
        <Card
          title={t('Recent orders')}
          actions={<Link to="/admin/orders" className="ys-link" style={{ fontSize: 13 }}>{t('View all')}</Link>}
          bodyClassName={null}
        >
          {loading ? <SkeletonRows rows={4} /> : (data?.recentOrders || []).length === 0 ? (
            <p className="ys-muted" style={{ padding: 20, margin: 0, fontSize: 14 }}>{t('No orders yet.')}</p>
          ) : (
            <div className="ys-table-wrap">
              <table className="ys-table responsive">
                <thead>
                  <tr><th>{t('Order')}</th><th>{t('Customer')}</th><th>{t('Order status')}</th><th>{t('Payment status')}</th><th className="num">{t('Total')}</th></tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order._id}>
                      <td className="ys-td-main"><strong>#{order.orderNumber || order._id.slice(-8).toUpperCase()}</strong><p className="ys-cell-sub">{new Date(order.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</p></td>
                      <td data-label={t('Customer')}>{order.user?.name || t('Customer')}</td>
                      <td data-label={t('Order status')}><StatusBadge status={order.status} /></td>
                      <td data-label={t('Payment status')}><StatusBadge status={order.paymentStatus || 'pending'} /></td>
                      <td data-label={t('Total')} className="num">{money(order.total, order.currency || 'USD')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t('Order volume')} subtitle={t('Orders placed per month')}>
          {loading ? <SkeletonRows rows={1} height={200} /> : (
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#eef1f4" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip formatter={(v) => [v, t('Orders')]} contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="orders" stroke={ORANGE} strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="ys-grid-halves">
        <Card title={t('Top cities')} subtitle={t('Paid sales in {code} by delivery city', { code: chartCurrency })} bodyClassName={null}>
          <RankedList items={data?.salesByLocation?.[chartCurrency]} loading={loading} empty={t('No sales in {code} yet.', { code: chartCurrency })} format={(v) => money(v)} />
        </Card>
        <Card title={t('Last month')} subtitle={t('Paid order totals in {code}', { code: chartCurrency })} bodyClassName={null}>
          {loading ? <SkeletonRows rows={4} /> : (
            <ul className="adm-summary">
              {[
                [t('Subtotal'), last.subtotal],
                [t('Discounts'), -(Number(last.discount) || 0)],
                [t('Delivery'), last.shipping],
                [t('Total'), last.total, true],
              ].map(([label, value, strong]) => (
                <li key={label} className={strong ? 'strong' : ''}><span>{label}</span><span>{money(value || 0)}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function RankedList({ items = [], loading, empty, format }) {
  if (loading) return <SkeletonRows rows={4} />;
  if (!items?.length) return <p className="ys-muted" style={{ padding: 20, margin: 0, fontSize: 14 }}>{empty}</p>;
  const max = Math.max(...items.map((i) => Number(i.value) || 0), 1);
  return (
    <ul className="adm-ranked">
      {items.map((item) => (
        <li key={item.name}>
          <div className="adm-ranked-row"><span>{item.name}</span><strong>{format(item.value)}</strong></div>
          <div className="adm-ranked-bar"><span style={{ width: `${(Number(item.value) / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
