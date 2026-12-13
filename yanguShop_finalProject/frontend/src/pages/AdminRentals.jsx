/*
This page lets admins review rental requests.
AI contribution: 83%; Personal effort: 17%.
With AI, I mapped the review steps from booking to payout.
Rental approval, agent work, and landlord payment each need their own state.
*/

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Home, Wallet } from 'lucide-react';
import apartmentService from '../services/apartment.service';
import { errorMessage, useToast } from '../context/ToastContext';
import { useTranslation } from '../hooks/useTranslation';
import { formatMoney } from '../utils/money';
import { Card, EmptyState, ErrorAlert, PageHeader, SkeletonRows, StatusBadge } from '../components/ui';

export default function AdminRentals() {
  const { t, locale } = useTranslation();
  const { notify } = useToast();
  const [bookings, setBookings] = useState([]);
  const [agents, setAgents] = useState([]);
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [references, setReferences] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apartmentService.getAdminRentalRequests({ status, limit: 50 });
      setBookings(response.data?.bookings || []);
      setAgents(response.data?.agents || []);
    } catch (err) {
      setError(errorMessage(err, t('Could not load rental requests.')));
    } finally {
      setLoading(false);
    }
  }, [status, t]);

  useEffect(() => { load(); }, [load]);

  const update = async (booking, payload) => {
    setBusy(booking._id);
    try {
      await apartmentService.updateAdminRentalRequest(booking._id, payload);
      notify(t('Rental request updated.'), 'success');
      await load();
    } catch (err) {
      notify(errorMessage(err, t('Could not update the rental request.')), 'error');
    } finally {
      setBusy('');
    }
  };

  const recordPayout = async (booking) => {
    const reference = (references[booking._id] || '').trim();
    if (!reference) {
      notify(t('Enter the bank or mobile-money transfer reference.'), 'error');
      return;
    }
    setBusy(booking._id);
    try {
      await apartmentService.recordLandlordPayout(booking._id, { reference });
      notify(t('Landlord payout recorded.'), 'success');
      await load();
    } catch (err) {
      notify(errorMessage(err, t('Could not record the landlord payout.')), 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div>
      <PageHeader
        title={t('Apartment rentals')}
        subtitle={t('Assign agents, confirm rentals, review the 5% commission and record landlord payouts.')}
      />
      <ErrorAlert message={error} onRetry={load} />
      <Card bodyClassName={null}>
        <div className="ys-toolbar">
          <select className="ys-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('Rental status')}>
            <option value="all">{t('All rental requests')}</option>
            <option value="requested">{t('Awaiting review')}</option>
            <option value="confirmed">{t('Awaiting rent payment')}</option>
            <option value="paid">{t('Paid rentals')}</option>
            <option value="cancelled">{t('Cancelled')}</option>
          </select>
        </div>
        {loading ? <div style={{ padding: 16 }}><SkeletonRows rows={5} /></div> : bookings.length === 0 ? (
          <EmptyState icon={Home} title={t('No rental requests')} message={t('Tenant booking requests will appear here.')} />
        ) : (
          <div className="ys-table-wrap">
            <table className="ys-table responsive">
              <thead>
                <tr><th>{t('Tenant and apartment')}</th><th>{t('Rent and split')}</th><th>{t('Agent and tour')}</th><th>{t('Status')}</th><th className="actions">{t('Actions')}</th></tr>
              </thead>
              <tbody>
                {bookings.map((booking) => {
                  const canConfirm = booking.status === 'requested'
                    && booking.assignedAgent
                    && (!booking.tourRequired || booking.tourStatus === 'completed');
                  return (
                    <tr key={booking._id}>
                      <td className="ys-td-main" data-label={t('Tenant and apartment')}>
                        <p className="ys-cell-title">{booking.tenant?.name || '—'}</p>
                        <p className="ys-cell-sub">{booking.tenant?.email}{booking.tenant?.phone ? ` · ${booking.tenant.phone}` : ''}</p>
                        <p className="ys-cell-title" style={{ marginTop: 8 }}>{booking.apartment?.title || '—'}</p>
                        <p className="ys-cell-sub">{booking.apartment?.location || ''}</p>
                      </td>
                      <td data-label={t('Rent and split')}>
                        <p>{t('Rent per month')}: <strong>{formatMoney(booking.rentAmount, booking.currency)}</strong></p>
                        <p className="ys-cell-sub">{t('Minimum term')}: {booking.minimumRentalMonths || 1} {t('months')}</p>
                        {booking.paidMonths > 0 && (
                          <p className="ys-cell-sub">{t('{months} months paid', { months: booking.paidMonths })} · {t('Total paid')}: {formatMoney(booking.rentAmount * booking.paidMonths, booking.currency)}</p>
                        )}
                        <p className="ys-cell-sub">{t('YanguShop commission (5%)')}: {formatMoney(booking.commissionAmount, booking.currency)}</p>
                        <p className="ys-cell-sub">{t('Landlord receives')}: {formatMoney(booking.landlordAmount, booking.currency)}</p>
                        {booking.paymentStatus && <p className="ys-cell-sub">{t('Payment')}: {t(booking.paymentStatus)}</p>}
                        {booking.payoutReference && <p className="ys-cell-sub">{t('Payout reference')}: {booking.payoutReference}</p>}
                      </td>
                      <td data-label={t('Agent and tour')}>
                        <select
                          className="ys-select"
                          value={booking.assignedAgent?._id || ''}
                          disabled={busy === booking._id || booking.status === 'paid' || booking.status === 'cancelled'}
                          onChange={(e) => update(booking, { assignedAgentId: e.target.value || null })}
                          aria-label={t('Assign agent for {tenant}', { tenant: booking.tenant?.name || '' })}
                        >
                          <option value="">{t('Choose an active agent')}</option>
                          {agents.map((agent) => <option key={agent._id} value={agent._id}>{agent.name}</option>)}
                        </select>
                        {booking.tourRequired ? (
                          <p className="ys-cell-sub" style={{ marginTop: 6 }}>
                            <CalendarDays size={13} /> {t(booking.tourStatus)}
                            {booking.tourDate ? ` · ${new Date(`${booking.tourDate}T00:00:00`).toLocaleDateString(locale)}` : ''}
                            {booking.tourTime ? ` ${booking.tourTime}` : ''}
                            {booking.preferredDate && !booking.tourDate ? ` · ${t('Preferred')}: ${new Date(`${booking.preferredDate}T00:00:00`).toLocaleDateString(locale)}` : ''}
                          </p>
                        ) : <p className="ys-cell-sub">{t('No tour requested')}</p>}
                        {booking.message && <p className="ys-cell-sub">{booking.message}</p>}
                      </td>
                      <td data-label={t('Status')}>
                        <StatusBadge status={booking.status} label={t(booking.status)} />
                        {booking.status === 'paid' && <p className="ys-cell-sub">{t(booking.payoutStatus === 'paid' ? 'Payout complete' : 'Payout due')}</p>}
                        {booking.createdAt && <p className="ys-cell-sub">{new Date(booking.createdAt).toLocaleDateString(locale)}</p>}
                      </td>
                      <td className="actions" data-label={t('Actions')}>
                        {booking.status === 'requested' && (
                          <button
                            type="button"
                            className="ys-btn ys-btn-primary ys-btn-sm"
                            disabled={!canConfirm || busy === booking._id}
                            onClick={() => update(booking, { status: 'confirmed' })}
                            title={!booking.assignedAgent ? t('Assign an agent first') : booking.tourRequired && booking.tourStatus !== 'completed' ? t('The agent must complete the tour first') : ''}
                          >
                            {t('Confirm rental')}
                          </button>
                        )}
                        {booking.status === 'requested' && (
                          <button type="button" className="ys-btn ys-btn-ghost ys-btn-sm" disabled={busy === booking._id} onClick={() => update(booking, { status: 'cancelled' })}>
                            {t('Cancel request')}
                          </button>
                        )}
                        {booking.status === 'paid' && booking.payoutStatus === 'pending' && (
                          <div style={{ display: 'grid', gap: 6, minWidth: 180 }}>
                            <span className="ys-cell-sub"><Wallet size={13} /> {t('Pay landlord')}: {formatMoney(booking.landlordAmount, booking.currency)}</span>
                            <input
                              className="ys-input"
                              value={references[booking._id] || ''}
                              onChange={(e) => setReferences((current) => ({ ...current, [booking._id]: e.target.value }))}
                              placeholder={t('Transfer reference')}
                              aria-label={t('Landlord payout reference')}
                            />
                            <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" disabled={busy === booking._id} onClick={() => recordPayout(booking)}>
                              {t('Record payout')}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
