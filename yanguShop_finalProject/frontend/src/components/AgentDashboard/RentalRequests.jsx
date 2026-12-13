import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Home, Mail, Phone } from 'lucide-react';
import apartmentService from '../../services/apartment.service';
import { errorMessage, useToast } from '../../context/ToastContext';
import { useTranslation } from '../../hooks/useTranslation';
import { Card, EmptyState, ErrorAlert, SkeletonRows } from '../ui';

export default function RentalRequests() {
  const { t, locale } = useTranslation();
  const { notify } = useToast();
  const [bookings, setBookings] = useState([]);
  const [dates, setDates] = useState({});
  const [times, setTimes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apartmentService.getAssignedRentalRequests();
      const rows = response.data?.bookings || [];
      setBookings(rows);
      setDates((current) => Object.fromEntries(rows.map((item) => [item._id, current[item._id] || item.preferredDate || ''])));
      setTimes((current) => Object.fromEntries(rows.map((item) => [item._id, current[item._id] || item.preferredTime || ''])));
    } catch (err) {
      setError(errorMessage(err, t('Could not load assigned rental requests.')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const updateTour = async (booking, tourStatus) => {
    const payload = { tourStatus };
    if (tourStatus === 'scheduled') {
      if (!dates[booking._id]) {
        notify(t('Choose a tour date.'), 'error');
        return;
      }
      payload.tourDate = dates[booking._id];
      payload.tourTime = times[booking._id] || null;
    }
    setBusy(booking._id);
    try {
      await apartmentService.updateAssignedTour(booking._id, payload);
      notify(t('Tour updated.'), 'success');
      await load();
    } catch (err) {
      notify(errorMessage(err, t('Could not update the tour.')), 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <Card title={t('Assigned rental requests')} subtitle={t('Coordinate apartment requests and agent-led tours with tenants.')}>
      <ErrorAlert message={error} onRetry={load} />
      {loading ? <SkeletonRows rows={3} /> : bookings.length === 0 ? (
        <EmptyState icon={Home} title={t('No rental requests assigned')} message={t('New requests assigned to you by an administrator will appear here.')} />
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {bookings.map((booking) => (
            <section key={booking._id} className="ys-card" style={{ padding: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, color: 'var(--gray-900)' }}>{booking.apartment?.title || t('Apartment')}</h3>
              <p className="ys-cell-sub">{booking.apartment?.location || ''} · {t('Rental request')}: {t(booking.status)}</p>
              <p style={{ margin: '10px 0 4px', fontWeight: 600 }}>{booking.tenant?.name || '—'}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 13 }}>
                {booking.tenant?.email && <a className="ys-link" href={`mailto:${booking.tenant.email}`}><Mail size={14} /> {booking.tenant.email}</a>}
                {booking.tenant?.phone && <a className="ys-link" href={`tel:${booking.tenant.phone}`}><Phone size={14} /> {booking.tenant.phone}</a>}
              </div>
              {booking.message && <p className="ys-cell-sub" style={{ marginTop: 8 }}>{booking.message}</p>}
              {booking.tourRequired ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 8, marginTop: 12 }}>
                  {booking.tourStatus === 'requested' && (
                    <>
                      <label className="ys-field">
                        <span className="ys-label">{t('Tour date')}</span>
                        <input className="ys-input" type="date" min={new Date().toISOString().split('T')[0]} value={dates[booking._id] || ''} onChange={(e) => setDates((current) => ({ ...current, [booking._id]: e.target.value }))} />
                      </label>
                      <label className="ys-field">
                        <span className="ys-label">{t('Tour time')}</span>
                        <input className="ys-input" type="time" value={times[booking._id] || ''} onChange={(e) => setTimes((current) => ({ ...current, [booking._id]: e.target.value }))} />
                      </label>
                      <button type="button" className="ys-btn ys-btn-primary" disabled={busy === booking._id} onClick={() => updateTour(booking, 'scheduled')}>
                        <CalendarDays size={15} /> {t('Schedule tour')}
                      </button>
                    </>
                  )}
                  {booking.tourStatus === 'scheduled' && (
                    <>
                      <span className="ys-cell-sub">
                        {t('Scheduled')}: {booking.tourDate ? new Date(`${booking.tourDate}T00:00:00`).toLocaleDateString(locale) : '—'} {booking.tourTime || ''}
                      </span>
                      <button type="button" className="ys-btn ys-btn-secondary" disabled={busy === booking._id} onClick={() => updateTour(booking, 'completed')}>
                        {t('Mark tour complete')}
                      </button>
                    </>
                  )}
                  {booking.tourStatus === 'completed' && <span className="ys-badge ys-badge-success">{t('Tour completed')}</span>}
                </div>
              ) : (
                <p className="ys-cell-sub" style={{ marginTop: 10 }}>{t('Tenant did not request a tour. Please coordinate the rental request with them.')}</p>
              )}
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}
