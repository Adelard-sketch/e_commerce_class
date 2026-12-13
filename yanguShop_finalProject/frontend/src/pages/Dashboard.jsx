/*
This page summarizes a customer's orders and rentals.
AI contribution: 82%; Personal effort: 18%.
With AI, I organized order and rental activity for customers.
The next account action should be easy to spot.
*/

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Receipt, Wallet, PackageCheck, Clock, Store, Home, KeyRound, Mail, Phone, User, CalendarDays } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import orderService from '../services/order.service';
import apartmentService from '../services/apartment.service';
import paymentService from '../services/payment.service';
import { formatMoney, formatTotals } from '../utils/money';
import { useTranslation } from '../hooks/useTranslation';
import { errorMessage } from '../context/ToastContext';
import { Card, EmptyState, ErrorAlert, PageHeader, SkeletonRows, StatCard, StatusBadge } from '../components/ui';

export default function Dashboard() {
  const { t, lang, locale } = useTranslation();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rentalRequests, setRentalRequests] = useState([]);
  const [rentalsLoading, setRentalsLoading] = useState(true);
  const [rentalsError, setRentalsError] = useState('');
  const [payingRental, setPayingRental] = useState('');
  const [rentalMonths, setRentalMonths] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await orderService.getUserDashboard());
    } catch (err) {
      setError(errorMessage(err, t('Could not load your account summary.')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let active = true;
    apartmentService.getMyRentalRequests()
      .then((response) => { if (active) setRentalRequests(response.data?.bookings || []); })
      .catch((err) => { if (active) setRentalsError(errorMessage(err, t('Could not load your rental requests.'))); })
      .finally(() => { if (active) setRentalsLoading(false); });
    return () => { active = false; };
  }, [t]);

  const payRental = async (booking) => {
    const months = Number(rentalMonths[booking._id] ?? booking.minimumRentalMonths ?? 1);
    const minimumMonths = booking.minimumRentalMonths || 1;
    if (!Number.isInteger(months) || months < minimumMonths || months > 24) {
      setRentalsError(t('Choose a term between {minimum} and 24 months.', { minimum: minimumMonths }));
      return;
    }
    setPayingRental(booking._id);
    setRentalsError('');
    try {
      const response = await paymentService.initiatePayment({
        rentalBooking: booking._id,
        months,
        method: 'mobile',
      });
      if (!response?.paymentId || !response?.checkoutUrl) {
        throw new Error(t('The payment could not be started. Please try again.'));
      }
      sessionStorage.setItem('pendingPaymentId', String(response.paymentId));
      sessionStorage.setItem('pendingRentalBookingId', String(booking._id));
      sessionStorage.setItem('pendingPaymentMethod', 'mobile');
      window.location.assign(response.checkoutUrl);
    } catch (err) {
      setRentalsError(err.message || t('The payment could not be started. Please try again.'));
      setPayingRental('');
    }
  };

  const checkRentalPayment = (booking) => {
    sessionStorage.setItem('pendingPaymentId', String(booking.paymentId));
    sessionStorage.setItem('pendingRentalBookingId', String(booking._id));
    navigate('/payment/complete');
  };

  const stats = data?.stats || {};
  const recent = data?.recentOrders || [];
  const firstName = user?.name?.split(' ')[0] || '';

  return (
    <div>
      <PageHeader
        title={firstName ? t('Hello, {name}', { name: firstName }) : t('Hello')}
        subtitle={t('Your orders and account at a glance.')}
        actions={<Link to="/shop" className="ys-btn ys-btn-primary"><Store size={16} /> {t('Continue shopping')}</Link>}
      />

      <ErrorAlert message={error} onRetry={load} />

      <div className="ys-stats">
        <StatCard icon={Receipt} label={t('Orders')} value={loading ? '…' : (stats.totalOrders || 0)} hint={t('All time')} />
        <StatCard icon={Wallet} tone="purple" label={t('Total spent')} value={loading ? '…' : formatTotals(stats.spentByCurrency, { lang })} hint={t('Paid orders, per currency')} />
        <StatCard icon={PackageCheck} tone="green" label={t('Delivered')} value={loading ? '…' : (stats.deliveredOrders || 0)} hint={t('{count} on the way', { count: stats.shippedOrders || 0 })} />
        <StatCard icon={Clock} tone="orange" label={t('Pending')} value={loading ? '…' : (stats.pendingOrders || 0)} hint={t('Awaiting confirmation')} />
      </div>

      <div className="ys-grid-2">
        <div style={{ display: 'grid', gap: 20, alignContent: 'start' }}>
          <Card title={t('Recent orders')} actions={<Link to="/orders" className="ys-link" style={{ fontSize: 13 }}>{t('View all')}</Link>} bodyClassName={null}>
            {loading ? <SkeletonRows rows={4} /> : recent.length === 0 ? (
              <EmptyState icon={Receipt} title={t('No orders yet')} message={t('When you place an order it will appear here so you can follow it.')} action={<Link to="/shop" className="ys-btn ys-btn-primary">{t('Shop now')}</Link>} />
            ) : (
              <div className="ys-table-wrap">
                <table className="ys-table responsive">
                  <thead><tr><th>{t('Order')}</th><th>{t('Date')}</th><th>{t('Status')}</th><th className="num">{t('Total')}</th></tr></thead>
                  <tbody>
                    {recent.map((o) => (
                      <tr key={o._id}>
                        <td className="ys-td-main"><p className="ys-cell-title">#{o.orderNumber || o._id.slice(-8).toUpperCase()}</p><p className="ys-cell-sub">{(o.items || []).length === 1 ? t('1 item') : t('{count} items', { count: (o.items || []).length })}</p></td>
                        <td data-label={t('Date')}>{new Date(o.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                        <td data-label={t('Status')}><StatusBadge status={o.status} /></td>
                        <td data-label={t('Total')} className="num"><strong>{formatMoney(o.total, o.currency, { lang })}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title={t('My apartment rental requests')} subtitle={t('Choose how many months to pay after YanguShop confirms your rental.')}>
            <ErrorAlert message={rentalsError} />
            {rentalsLoading ? <SkeletonRows rows={2} /> : rentalRequests.length === 0 ? (
              <EmptyState icon={Home} title={t('No rental requests yet')} message={t('Your apartment requests and agent-led tours will appear here.')} action={<Link to="/apartments" className="ys-btn ys-btn-secondary">{t('Find an apartment')}</Link>} />
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {rentalRequests.map((booking) => {
                  const minimumMonths = booking.minimumRentalMonths || 1;
                  const selectedMonths = Number(rentalMonths[booking._id] ?? minimumMonths);
                  const validMonths = Number.isInteger(selectedMonths) && selectedMonths >= minimumMonths && selectedMonths <= 24;
                  return (
                  <section key={booking._id} className="ys-card" style={{ padding: 16 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: 16 }}>{booking.apartment?.title || t('Apartment')}</h3>
                        <p className="ys-cell-sub">{booking.apartment?.location || ''}</p>
                      </div>
                      <StatusBadge status={booking.status} label={t(booking.status)} />
                    </div>
                    <p style={{ margin: '10px 0 4px' }}><strong>{t('Rent per month')}: {formatMoney(booking.rentAmount, booking.currency, { lang })}</strong></p>
                    <p className="ys-cell-sub">{t('Minimum term: {months} months', { months: minimumMonths })}{booking.paidMonths ? ` · ${t('{months} months paid', { months: booking.paidMonths })}` : ''}</p>
                    {booking.tourRequired && (
                      <p className="ys-cell-sub"><CalendarDays size={14} /> {t(booking.tourStatus)}{booking.tourDate ? ` · ${new Date(`${booking.tourDate}T00:00:00`).toLocaleDateString(locale)}` : ''}</p>
                    )}
                    {booking.assignedAgent && (
                      <p className="ys-cell-sub">
                        {t('Assigned agent')}: {booking.assignedAgent.name}
                        {booking.assignedAgent.phone ? <> · <a className="ys-link" href={`tel:${booking.assignedAgent.phone}`}>{booking.assignedAgent.phone}</a></> : null}
                      </p>
                    )}
                    {booking.status === 'confirmed' && booking.paymentStatus !== 'initiated' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginTop: 12 }}>
                        <label className="ys-field">
                          <span className="ys-label">{t('Months to pay')}</span>
                          <input
                            className="ys-input"
                            type="number"
                            inputMode="numeric"
                            min={minimumMonths}
                            max="24"
                            step="1"
                            value={rentalMonths[booking._id] ?? minimumMonths}
                            onChange={(event) => setRentalMonths((current) => ({ ...current, [booking._id]: event.target.value }))}
                          />
                        </label>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <p className="ys-cell-sub">{t('Amount due')}: <strong>{formatMoney(booking.rentAmount * selectedMonths, booking.currency, { lang })}</strong></p>
                          <p className="ys-cell-sub">{t('Choose your payment method on Paystack secure checkout.')}</p>
                          <button type="button" className="ys-btn ys-btn-primary" disabled={payingRental === booking._id || !validMonths} onClick={() => payRental(booking)}>
                            <Wallet size={15} /> {payingRental === booking._id ? t('Opening payment…') : t('Pay {months} months', { months: selectedMonths })}
                          </button>
                        </div>
                      </div>
                    )}
                    {booking.status === 'confirmed' && booking.paymentStatus === 'initiated' && (
                      <div>
                        <p className="ys-cell-sub">{t('Payment is being processed.')}</p>
                        <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => checkRentalPayment(booking)}>
                          {t('Check payment status')}
                        </button>
                      </div>
                    )}
                    {booking.status === 'paid' && <p className="ys-badge ys-badge-success" style={{ marginTop: 8 }}>{t('Rent payment complete')}</p>}
                  </section>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div style={{ display: 'grid', gap: 20, alignContent: 'start' }}>
          <Card title={t('My profile')}>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12, fontSize: 14 }}>
              <li style={{ display: 'flex', gap: 10, alignItems: 'center' }}><User size={16} className="ys-muted" /> {user?.name || '—'}</li>
              <li style={{ display: 'flex', gap: 10, alignItems: 'center', wordBreak: 'break-all' }}><Mail size={16} className="ys-muted" /> {user?.email || '—'}</li>
              <li style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Phone size={16} className="ys-muted" /> {user?.phone || t('No phone number added')}</li>
            </ul>
            <Link to="/forgot" className="ys-btn ys-btn-secondary ys-btn-sm" style={{ marginTop: 16 }}><KeyRound size={14} /> {t('Change password')}</Link>
          </Card>
          <Card title={t('Explore')}>
            <div style={{ display: 'grid', gap: 8 }}>
              <Link to="/shop" className="ys-btn ys-btn-secondary" style={{ justifyContent: 'flex-start' }}><Store size={16} /> {t('Shop products')}</Link>
              <Link to="/apartments" className="ys-btn ys-btn-secondary" style={{ justifyContent: 'flex-start' }}><Home size={16} /> {t('Find an apartment')}</Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
