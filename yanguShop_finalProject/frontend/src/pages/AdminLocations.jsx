/*
This page lets admins maintain delivery locations.
AI contribution: 20%; Personal effort: 80%.
I used AI to simplify the city and delivery-location form.
Checkout depends on accurate delivery locations.
*/

import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, Pencil, Plus } from 'lucide-react';
import { adminLocations, createLocation, updateLocation } from '../services/locale.service';
import { errorMessage, useToast } from '../context/ToastContext';
import { useTranslation } from '../hooks/useTranslation';
import { Card, EmptyState, ErrorAlert, Modal, PageHeader, SkeletonRows } from '../components/ui';

const EMPTY = { name: '', slug: '', province: '', country: 'CD', latitude: '', longitude: '', sortOrder: '0', isActive: true, deliveryInfo: { fr: '', en: '', sw: '' } };

/* Cities where YanguShop sells and lists apartments (Lubumbashi, Goma, …). New cities can be
   added without code changes; products and apartments are then assigned to them. */
export default function AdminLocations() {
  const { t } = useTranslation();
  const { notify } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | {} (new) | location
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await adminLocations());
    } catch (err) {
      setError(errorMessage(err, t('Could not load the cities.')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const open = (loc) => {
    setFormError('');
    setEditing(loc || {});
    setForm(loc ? {
      name: loc.name, slug: loc.slug, province: loc.province || '', country: loc.country || 'CD',
      latitude: loc.latitude ?? '', longitude: loc.longitude ?? '', sortOrder: String(loc.sortOrder ?? 0), isActive: loc.isActive,
      deliveryInfo: { fr: '', en: '', sw: '', ...(loc.deliveryInfo || {}) },
    } : EMPTY);
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const setInfo = (lang) => (e) => setForm((f) => ({ ...f, deliveryInfo: { ...f.deliveryInfo, [lang]: e.target.value } }));

  const save = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) { setFormError(t('Enter the city name.')); return; }
    setSaving(true);
    setFormError('');
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      province: form.province.trim() || null,
      country: form.country.trim().toUpperCase() || 'CD',
      latitude: form.latitude === '' ? null : Number(form.latitude),
      longitude: form.longitude === '' ? null : Number(form.longitude),
      sortOrder: Number(form.sortOrder) || 0,
      isActive: Boolean(form.isActive),
      deliveryInfo: Object.fromEntries(Object.entries(form.deliveryInfo).map(([k, v]) => [k, v.trim() || null])),
    };
    try {
      if (editing?._id) await updateLocation(editing._id, payload);
      else await createLocation(payload);
      notify(t('City saved.'), 'success');
      setEditing(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err, t('The city could not be saved.')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('Cities')}
        subtitle={t('Cities where products are delivered and apartments are listed. Products and apartments are assigned to cities in their own forms.')}
        actions={<button type="button" className="ys-btn ys-btn-primary" onClick={() => open(null)}><Plus size={16} /> {t('Add city')}</button>}
      />
      <ErrorAlert message={error} onRetry={load} />
      <Card bodyClassName={null}>
        {loading ? <SkeletonRows rows={3} /> : !items.length ? (
          <EmptyState icon={MapPin} title={t('No cities yet')} />
        ) : (
          <div className="ys-table-wrap">
            <table className="ys-table responsive">
              <thead><tr><th>{t('City')}</th><th>{t('Province')}</th><th className="num">{t('Products')}</th><th className="num">{t('Apartments')}</th><th>{t('Status')}</th><th className="actions"><span className="ys-sr-only">{t('Actions')}</span></th></tr></thead>
              <tbody>
                {items.map((loc) => (
                  <tr key={loc._id}>
                    <td className="ys-td-main"><p className="ys-cell-title">{loc.name}</p><p className="ys-cell-sub">{loc.slug}</p></td>
                    <td data-label={t('Province')}>{loc.province || '—'}</td>
                    <td data-label={t('Products')} className="num">{loc.productCount}</td>
                    <td data-label={t('Apartments')} className="num">{loc.apartmentCount}</td>
                    <td data-label={t('Status')}><span className={`ys-badge ${loc.isActive ? 'ys-badge-success' : 'ys-badge-neutral'}`}>{loc.isActive ? t('Active') : t('Hidden')}</span></td>
                    <td className="actions"><button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => open(loc)}><Pencil size={14} /> {t('Edit')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={editing !== null}
        title={editing?._id ? t('Edit city') : t('Add city')}
        onClose={() => !saving && setEditing(null)}
        footer={(
          <>
            <button type="button" className="ys-btn ys-btn-secondary" onClick={() => setEditing(null)} disabled={saving}>{t('Cancel')}</button>
            <button type="submit" form="loc-form" className="ys-btn ys-btn-primary" disabled={saving}>{saving ? t('Saving…') : t('Save')}</button>
          </>
        )}
      >
        <form id="loc-form" onSubmit={save} noValidate className="ys-form-grid">
          {formError && <div className="span-2"><ErrorAlert message={formError} /></div>}
          <div className="ys-field"><label className="ys-label" htmlFor="loc-name">{t('Name')}<span className="req">*</span></label><input id="loc-name" className="ys-input" value={form.name} onChange={set('name')} maxLength={120} /></div>
          <div className="ys-field"><label className="ys-label" htmlFor="loc-slug">{t('Short code')}</label><input id="loc-slug" className="ys-input" value={form.slug} onChange={set('slug')} maxLength={60} placeholder="lubumbashi" disabled={Boolean(editing?._id)} /></div>
          <div className="ys-field"><label className="ys-label" htmlFor="loc-province">{t('Province')}</label><input id="loc-province" className="ys-input" value={form.province} onChange={set('province')} maxLength={120} /></div>
          <div className="ys-field"><label className="ys-label" htmlFor="loc-order">{t('Display order')}</label><input id="loc-order" className="ys-input" type="number" min="0" value={form.sortOrder} onChange={set('sortOrder')} /></div>
          <div className="ys-field"><label className="ys-label" htmlFor="loc-lat">{t('Latitude')}</label><input id="loc-lat" className="ys-input" type="number" step="0.0001" value={form.latitude} onChange={set('latitude')} /></div>
          <div className="ys-field"><label className="ys-label" htmlFor="loc-lng">{t('Longitude')}</label><input id="loc-lng" className="ys-input" type="number" step="0.0001" value={form.longitude} onChange={set('longitude')} /></div>
          <p className="ys-help span-2" style={{ margin: 0 }}>{t('Coordinates let the site suggest the nearest city when a visitor shares their location.')}</p>
          {[['fr', 'Delivery information (French)'], ['en', 'Delivery information (English)'], ['sw', 'Delivery information (Swahili)']].map(([code, label]) => (
            <div className="ys-field span-2" key={code}>
              <label className="ys-label" htmlFor={`loc-info-${code}`}>{t(label)}</label>
              <input id={`loc-info-${code}`} className="ys-input" value={form.deliveryInfo[code]} onChange={setInfo(code)} maxLength={300} />
            </div>
          ))}
          <label className="ys-check span-2"><input type="checkbox" checked={form.isActive} onChange={set('isActive')} /> {t('Visible to customers')}</label>
        </form>
      </Modal>
    </div>
  );
}
