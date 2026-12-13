/*
This page lets admins manage rental listings.
AI contribution: 67%; Personal effort: 33%.
I used AI to connect listing edits with rental availability.
Changing a rental listing should never hide its current status.
*/

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2, Search, Plus, Pencil, Trash2, Star, Eye, MessageSquare, Home, KeyRound, ImagePlus, X, ArrowUp,
} from 'lucide-react';
import apartmentService from '../services/apartment.service';
import { resolveImageUrl } from '../services/product.service';
import { formatMoney, formatTotals, roundMoney } from '../utils/money';
import { usePreferences } from '../context/PreferencesContext';
import useDebounce from '../hooks/useDebounce';
import { errorMessage, useToast } from '../context/ToastContext';
import {
  APARTMENT_AVAILABILITY, APARTMENT_STATUSES, APARTMENT_TYPES, COMMON_AMENITIES,
} from '../constants/catalog';
import {
  Card, ConfirmDialog, EmptyState, ErrorAlert, Modal, PageHeader, Pagination, SearchInput, SkeletonRows, StatCard, StatusBadge,
} from '../components/ui';
import './AdminCatalog.css';
import { useTranslation } from '../hooks/useTranslation';

const LIMIT = 15;
const EMPTY_FORM = {
  title: '', type: 'apartment', location: '', locationId: '', neighborhood: '', currency: '', description: '', price: '', minimumRentalMonths: '1', size: '', bedrooms: '1', bathrooms: '1', floor: '',
  available: 'now', availableDate: '', status: 'active', featured: false, amenities: [], images: [],
  landlord: { name: '', phone: '', email: '' },
};
const typeLabel = (v) => APARTMENT_TYPES.find((t) => t.value === v)?.label || 'Apartment';

export default function AdminApartments() {
  const { t, locale } = useTranslation();
  const [tab, setTab] = useState('listings');
  const [stats, setStats] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [formTarget, setFormTarget] = useState(null); // null = closed, {} = new, apartment = edit

  const loadStats = useCallback(async () => {
    try {
      const res = await apartmentService.getApartmentStats();
      setStats(res.data?.overview || null);
    } catch { /* stats are optional */ }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  // "Add apartment" shortcut from the dashboard opens the form directly.
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setFormTarget({});
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return (
    <div>
      <PageHeader
        title={t('Apartments')}
        subtitle={t('List rental properties, manage availability and answer tour requests.')}
        actions={<button type="button" className="ys-btn ys-btn-primary" onClick={() => setFormTarget({})}><Plus size={16} /> {t('Add apartment')}</button>}
      />

      <div className="ys-stats">
        <StatCard icon={Building2} label={t('All listings')} value={stats ? stats.total : '…'} hint={stats ? `${stats.featured} featured` : ' '} />
        <StatCard icon={Home} tone="green" label={t('Active')} value={stats ? stats.active : '…'} hint={stats ? `${stats.inactive} hidden` : ' '} />
        <StatCard icon={KeyRound} tone="purple" label={t('Rented')} value={stats ? stats.rented : '…'} hint={stats ? t('Avg. {value} / month', { value: formatTotals(stats.averagePriceByCurrency || {}).replace(' + ', ' · ') }) : ' '} />
        <StatCard icon={MessageSquare} tone="orange" label={t('New inquiries')} value={stats ? stats.newInquiries : '…'} hint={stats ? t('{totalViews} views · {totalContacts} contacts', { totalViews: stats.totalViews, totalContacts: stats.totalContacts }) : ' '} />
      </div>

      <Card bodyClassName={null}>
        <div className="ys-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'listings'} className={`ys-tab${tab === 'listings' ? ' active' : ''}`} onClick={() => setTab('listings')}>{t('Listings')}</button>
          <button type="button" role="tab" aria-selected={tab === 'inquiries'} className={`ys-tab${tab === 'inquiries' ? ' active' : ''}`} onClick={() => setTab('inquiries')}>
            {t('Inquiries')}{stats?.newInquiries ? <span className="ys-badge ys-badge-warning" style={{ marginLeft: 6 }}>{stats.newInquiries}</span> : null}
          </button>
        </div>
        {tab === 'listings'
          ? <ListingsTab onEdit={setFormTarget} onChanged={loadStats} reloadKey={formTarget === null} />
          : <InquiriesTab onChanged={loadStats} />}
      </Card>

      {formTarget !== null && (
        <ApartmentForm
          apartment={formTarget._id ? formTarget : null}
          onClose={() => setFormTarget(null)}
          onSaved={() => { setFormTarget(null); loadStats(); }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
function ListingsTab({ onEdit, onChanged, reloadKey }) {
  const { t, locale } = useTranslation();
  const { notify } = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: LIMIT });
  const { locations: cities } = usePreferences();
  const [filters, setFilters] = useState({ status: 'all', type: 'all', available: 'all', bedrooms: '', city: 'all', sort: 'newest' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [confirm, setConfirm] = useState(null); // { ids, label }
  const [busy, setBusy] = useState(false);
  const debouncedSearch = useDebounce(search);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apartmentService.adminList({ ...filters, search: debouncedSearch.trim(), page, limit: LIMIT });
      setItems(res.data?.apartments || []);
      setPagination(res.data?.pagination || { page: 1, pages: 1, total: 0, limit: LIMIT });
      setSelected(new Set());
    } catch (err) {
      setError(errorMessage(err, t('Could not load apartments.')));
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch, page]);

  useEffect(() => { if (reloadKey) load(); }, [load, reloadKey]);
  useEffect(() => { setPage(1); }, [filters, debouncedSearch]);

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const replace = (updated) => setItems((list) => list.map((a) => (a._id === updated._id ? updated : a)));

  const changeStatus = async (apt, status) => {
    try {
      const res = await apartmentService.setStatus(apt._id, status);
      replace(res.data);
      notify(t('"{title}" is now {status}.', { title: apt.title, status: status }), 'success');
      onChanged();
    } catch (err) {
      notify(errorMessage(err, t('Could not change the status.')), 'error');
    }
  };

  const toggleFeatured = async (apt) => {
    try {
      const res = await apartmentService.updateApartment(apt._id, { featured: !apt.featured });
      replace(res.data);
      onChanged();
    } catch (err) {
      notify(errorMessage(err, t('Could not update the listing.')), 'error');
    }
  };

  const bulk = async (action, status) => {
    const ids = [...selected];
    if (!ids.length) return;
    if (action === 'delete') { setConfirm({ ids, label: `${ids.length} selected apartment${ids.length === 1 ? '' : 's'}` }); return; }
    try {
      await apartmentService.bulk(ids, action, status);
      notify(t('Updated {length} apartment{value}.', { length: ids.length, value: ids.length === 1 ? '' : 's' }), 'success');
      load();
      onChanged();
    } catch (err) {
      notify(errorMessage(err, t('Bulk update failed.')), 'error');
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      if (confirm.ids.length === 1) await apartmentService.deleteApartment(confirm.ids[0]);
      else await apartmentService.bulk(confirm.ids, 'delete');
      notify(t('Deleted {label}.', { label: confirm.label }), 'success');
      setConfirm(null);
      load();
      onChanged();
    } catch (err) {
      notify(errorMessage(err, t('Could not delete.')), 'error');
    } finally {
      setBusy(false);
    }
  };

  const allChecked = items.length > 0 && items.every((a) => selected.has(a._id));
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(items.map((a) => a._id)));
  const toggleOne = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const hasFilters = debouncedSearch || filters.status !== 'all' || filters.type !== 'all' || filters.available !== 'all' || filters.bedrooms || filters.city !== 'all';

  return (
    <>
      <div className="ys-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search title or location')} icon={Search} />
        <select className="ys-select" value={filters.city} onChange={setFilter('city')} aria-label={t('City')}>
          <option value="all">{t('All cities')}</option>
          {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <select className="ys-select" value={filters.status} onChange={setFilter('status')} aria-label={t('Status')}>
          <option value="all">{t('Any status')}</option>
          {APARTMENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{t(s.label)}</option>)}
        </select>
        <select className="ys-select" value={filters.type} onChange={setFilter('type')} aria-label={t('Type')}>
          <option value="all">{t('All types')}</option>
          {APARTMENT_TYPES.map((tItem) => <option key={tItem.value} value={tItem.value}>{t(tItem.label)}</option>)}
        </select>
        <select className="ys-select" value={filters.available} onChange={setFilter('available')} aria-label={t('Availability')}>
          <option value="all">{t('Any availability')}</option>
          {APARTMENT_AVAILABILITY.map((a) => <option key={a.value} value={a.value}>{t(a.label)}</option>)}
        </select>
        <select className="ys-select" value={filters.bedrooms} onChange={setFilter('bedrooms')} aria-label={t('Bedrooms')}>
          <option value="">{t('Any bedrooms')}</option>
          {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? t('Studio (0)') : `${n} bedroom${n > 1 ? 's' : ''}`}</option>)}
        </select>
        <select className="ys-select" value={filters.sort} onChange={setFilter('sort')} aria-label={t('Sort by')}>
          <option value="newest">{t('Newest first')}</option>
          <option value="oldest">{t('Oldest first')}</option>
          <option value="price_asc">{t('Price: low to high')}</option>
          <option value="price_desc">{t('Price: high to low')}</option>
          <option value="title">{t('Title A–Z')}</option>
          <option value="views">{t('Most viewed')}</option>
        </select>
      </div>

      {selected.size > 0 && (
        <div className="ys-toolbar" style={{ background: 'var(--navy-50)' }}>
          <strong style={{ fontSize: 13 }}>{t('{size} selected', { size: selected.size })}</strong>
          <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => bulk('status', 'active')}>{t('Mark active')}</button>
          <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => bulk('status', 'inactive')}>{t('Deactivate')}</button>
          <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => bulk('status', 'rented')}>{t('Mark rented')}</button>
          <button type="button" className="ys-btn ys-btn-danger-outline ys-btn-sm" onClick={() => bulk('delete')}><Trash2 size={14} /> {t('Delete')}</button>
        </div>
      )}

      <div style={{ padding: error ? 16 : 0 }}><ErrorAlert message={error} onRetry={load} /></div>

      {loading ? <SkeletonRows rows={5} height={56} /> : items.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={hasFilters ? t('No apartments match your filters') : t('No apartments listed yet')}
          message={hasFilters ? t('Try a different search or clear the filters.') : t('Add your first property so customers can find it.')}
          action={!hasFilters && <button type="button" className="ys-btn ys-btn-primary" onClick={() => onEdit({})}><Plus size={16} /> {t('Add apartment')}</button>}
        />
      ) : (
        <div className="ys-table-wrap">
          <table className="ys-table responsive">
            <thead>
              <tr>
                <th style={{ width: 36 }}><input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label={t('Select all')} /></th>
                <th>{t('Apartment')}</th><th>{t('Type')}</th><th className="num">{t('Rent / month')}</th><th>{t('Rooms')}</th><th>{t('Status')}</th><th>{t('Activity')}</th>
                <th className="actions"><span className="ys-sr-only">{t('Actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a._id} className={a.status === 'inactive' ? 'cat-row-inactive' : ''}>
                  <td data-label={t('Select')}><input type="checkbox" checked={selected.has(a._id)} onChange={() => toggleOne(a._id)} aria-label={t('Select {title}', { title: a.title })} /></td>
                  <td className="ys-td-main">
                    <div className="ys-cell-main">
                      {a.images?.[0] ? <img className="ys-thumb" src={resolveImageUrl(a.images[0])} alt="" loading="lazy" /> : <span className="ys-thumb cat-thumb-empty"><Building2 size={18} /></span>}
                      <div style={{ minWidth: 0 }}>
                        <p className="ys-cell-title">{t(a.title)}</p>
                        <p className="ys-cell-sub">{[a.neighborhood, a.city?.name].filter(Boolean).join(', ') || a.location}{!a.city && t(' · No city')}</p>
                      </div>
                    </div>
                  </td>
                  <td data-label={t('Type')}>{typeLabel(a.type)}</td>
                  <td data-label={t('Rent / month')} className="num"><strong>{formatMoney(a.price, a.currency)}</strong></td>
                  <td data-label={t('Rooms')}>{t('{bedrooms} bd · {bathrooms} ba', { bedrooms: a.bedrooms, bathrooms: a.bathrooms })}</td>
                  <td data-label={t('Status')}>
                    <select className="ys-select" style={{ minHeight: 32, width: 'auto', fontSize: 12 }} value={a.status} onChange={(e) => changeStatus(a, e.target.value)} aria-label={t('Status of {title}', { title: a.title })}>
                      {APARTMENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{t(s.label)}</option>)}
                    </select>
                  </td>
                  <td data-label={t('Activity')}><span className="ys-cell-sub" style={{ display: 'inline-flex', gap: 10 }}><span title={t('Views')}><Eye size={12} /> {a.views}</span><span title={t('Contacts')}><MessageSquare size={12} /> {a.contactCount}</span></span></td>
                  <td className="actions">
                    <button type="button" className="ys-icon-btn" onClick={() => toggleFeatured(a)} aria-pressed={a.featured} aria-label={a.featured ? t('Unfeature') : t('Feature')} title={a.featured ? t('Featured (click to remove)') : t('Feature this listing')}>
                      <Star size={16} className={a.featured ? 'cat-star' : ''} />
                    </button>
                    <button type="button" className="ys-icon-btn" onClick={() => onEdit(a)} aria-label={t('Edit {title}', { title: a.title })} title={t('Edit')}><Pencil size={16} /></button>
                    <button type="button" className="ys-icon-btn danger" onClick={() => setConfirm({ ids: [a._id], label: `"${a.title}"` })} aria-label={t('Delete {title}', { title: a.title })} title={t('Delete')}><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination {...pagination} onChange={setPage} />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={t('Delete apartment listing?')}
        message={confirm ? t('{label} will be permanently deleted together with its inquiries. To hide a listing temporarily, set it to inactive instead.', { label: confirm.label }) : ''}
        confirmLabel={t('Delete')}
        busy={busy}
        onConfirm={doDelete}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
function InquiriesTab({ onChanged }) {
  const { t, locale } = useTranslation();
  const { notify } = useToast();
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apartmentService.getInquiries({ status, page, limit: 20 });
      setItems(res.data?.inquiries || []);
      setPagination(res.data?.pagination || { page: 1, pages: 1, total: 0, limit: 20 });
    } catch (err) {
      setError(errorMessage(err, t('Could not load inquiries.')));
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => { load(); }, [load]);

  const update = async (inq, next) => {
    try {
      await apartmentService.updateInquiry(inq._id, next);
      setItems((list) => list.map((i) => (i._id === inq._id ? { ...i, status: next } : i)));
      onChanged();
    } catch (err) {
      notify(errorMessage(err, t('Could not update the inquiry.')), 'error');
    }
  };

  return (
    <>
      <div className="ys-toolbar">
        <select className="ys-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label={t('Inquiry status')}>
          <option value="all">{t('All inquiries')}</option>
          <option value="new">{t('New')}</option>
          <option value="contacted">{t('Contacted')}</option>
          <option value="closed">{t('Closed')}</option>
        </select>
      </div>
      <div style={{ padding: error ? 16 : 0 }}><ErrorAlert message={error} onRetry={load} /></div>
      {loading ? <SkeletonRows rows={4} /> : items.length === 0 ? (
        <EmptyState icon={MessageSquare} title={t('No inquiries')} message={t('Tour requests and messages from apartment pages will appear here.')} />
      ) : (
        <div className="ys-table-wrap">
          <table className="ys-table responsive">
            <thead><tr><th>{t('From')}</th><th>{t('Apartment')}</th><th>{t('Request')}</th><th>{t('Received')}</th><th>{t('Status')}</th></tr></thead>
            <tbody>
              {items.map((inq) => (
                <tr key={inq._id}>
                  <td className="ys-td-main">
                    <p className="ys-cell-title">{inq.name}</p>
                    <p className="ys-cell-sub"><a className="ys-link" href={`mailto:${inq.email}`}>{inq.email}</a>{inq.phone ? ` · ${inq.phone}` : ''}</p>
                  </td>
                  <td data-label={t('Apartment')}>{inq.apartment?.title || '—'}</td>
                  <td data-label={t('Request')} style={{ maxWidth: 320 }}>
                    <StatusBadge status={inq.type === 'tour' ? 'confirmed' : 'draft'} label={inq.type === 'tour' ? t('Tour') : t('Message')} />
                    {inq.preferredDate && <span className="ys-cell-sub"> {inq.preferredDate}{inq.preferredTime ? ` at ${inq.preferredTime}` : ''}</span>}
                    {inq.message && <p className="ys-cell-sub" style={{ whiteSpace: 'pre-line' }}>{inq.message}</p>}
                  </td>
                  <td data-label={t('Received')}>{new Date(inq.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</td>
                  <td data-label={t('Status')}>
                    <select className="ys-select" style={{ minHeight: 32, width: 'auto', fontSize: 12 }} value={inq.status} onChange={(e) => update(inq, e.target.value)} aria-label={t('Inquiry status')}>
                      <option value="new">{t('New')}</option><option value="contacted">{t('Contacted')}</option><option value="closed">{t('Closed')}</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination {...pagination} onChange={setPage} />
    </>
  );
}

/* ------------------------------------------------------------------ */
function fieldErrors(err) {
  const errors = err?.response?.data?.errors || {};
  return Object.fromEntries(Object.entries(errors).map(([key, messages]) => [key.split('.')[0], messages[0]]));
}

function ApartmentForm({ apartment, onClose, onSaved }) {
  const { t, locale } = useTranslation();
  const { notify } = useToast();
  const { locations: cities } = usePreferences();
  const isEdit = Boolean(apartment);
  const [form, setForm] = useState(() => (apartment ? {
    ...EMPTY_FORM,
    ...apartment,
    type: apartment.type || 'apartment',
    price: apartment.price ?? '', currency: apartment.currency || '', locationId: apartment.locationId || '', neighborhood: apartment.neighborhood || '', size: apartment.size || '', floor: apartment.floor ?? '',
    minimumRentalMonths: String(apartment.minimumRentalMonths ?? 1),
    bedrooms: String(apartment.bedrooms ?? 1), bathrooms: String(apartment.bathrooms ?? 1),
    availableDate: apartment.availableDate || '',
    landlord: { ...EMPTY_FORM.landlord, ...(apartment.landlord || {}) },
    amenities: apartment.amenities || [], images: apartment.images || [],
  } : EMPTY_FORM));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [customAmenity, setCustomAmenity] = useState('');
  const amenityOptions = useMemo(() => [...new Set([...COMMON_AMENITIES, ...form.amenities])], [form.amenities]);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };
  const setLandlord = (key) => (e) => setForm((f) => ({ ...f, landlord: { ...f.landlord, [key]: e.target.value } }));
  const toggleAmenity = (name) => setForm((f) => ({ ...f, amenities: f.amenities.includes(name) ? f.amenities.filter((a) => a !== name) : [...f.amenities, name] }));

  const upload = async (files) => {
    const list = Array.from(files || []).filter((f) => f.type.startsWith('image/') && f.size <= 5 * 1024 * 1024);
    if (!list.length) { notify(t('Choose JPG, PNG or WebP images up to 5 MB.'), 'error'); return; }
    if (form.images.length + list.length > 15) { notify(t('A listing can have up to 15 photos.'), 'error'); return; }
    setUploading(true);
    try {
      const res = await apartmentService.uploadApartmentImages(list);
      const urls = res.data?.images || [];
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
      notify(t('{length} photo{value} uploaded.', { length: urls.length, value: urls.length === 1 ? '' : 's' }), 'success');
    } catch (err) {
      notify(errorMessage(err, t('Upload failed.')), 'error');
    } finally {
      setUploading(false);
    }
  };

  const makeCover = (url) => setForm((f) => ({ ...f, images: [url, ...f.images.filter((u) => u !== url)] }));

  const validate = () => {
    const e = {};
    if (form.title.trim().length < 3) e.title = 'Enter a title (at least 3 characters).';
    if (!isEdit && form.images.length === 0) e.images = 'Upload at least one apartment photo.';
    if (!form.locationId) e.locationId = 'Choose the city.';
    if (!form.location.trim()) e.location = 'Enter the address or area.';
    if (!form.currency) e.currency = 'Choose the currency of the rent.';
    if (form.description.trim().length < 10) e.description = 'Describe the apartment (at least 10 characters).';
    if (form.price === '' || Number(form.price) < 0) e.price = 'Enter the monthly rent.';
    const minimumRentalMonths = Number(form.minimumRentalMonths);
    if (!Number.isInteger(minimumRentalMonths) || minimumRentalMonths < 1 || minimumRentalMonths > 24) e.minimumRentalMonths = 'Enter a minimum term between 1 and 24 months.';
    if (form.landlord.email && !/^\S+@\S+\.\S+$/.test(form.landlord.email)) e.landlord = 'Enter a valid landlord email.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const payload = {
      title: form.title.trim(), type: form.type, location: form.location.trim(), description: form.description.trim(),
      locationId: form.locationId, neighborhood: form.neighborhood.trim() || null, currency: form.currency,
      price: roundMoney(form.price, form.currency), minimumRentalMonths: Number(form.minimumRentalMonths), size: form.size === '' ? null : Number(form.size),
      bedrooms: Number(form.bedrooms), bathrooms: Number(form.bathrooms), floor: form.floor === '' ? null : Number(form.floor),
      available: form.available, availableDate: form.available === 'soon' && form.availableDate ? form.availableDate : null,
      status: form.status, featured: Boolean(form.featured), amenities: form.amenities, images: form.images,
      landlord: { name: form.landlord.name || null, phone: form.landlord.phone || null, email: form.landlord.email || null },
    };
    try {
      if (isEdit) await apartmentService.updateApartment(apartment._id, payload);
      else await apartmentService.createApartment(payload);
      notify(isEdit ? t('Apartment updated.') : t('Apartment created.'), 'success');
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      notify(errorMessage(err, t('Could not save the apartment.')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const Err = ({ name }) => (errors[name] ? <span className="ys-error-text">{errors[name]}</span> : null);

  return (
    <Modal
      open
      size="lg"
      title={isEdit ? t('Edit apartment') : t('Add apartment')}
      onClose={saving ? undefined : onClose}
      footer={(
        <>
          <button type="button" className="ys-btn ys-btn-secondary" onClick={onClose} disabled={saving}>{t('Cancel')}</button>
          <button type="submit" form="apartment-form" className="ys-btn ys-btn-primary" disabled={saving || uploading}>{saving ? t('Saving…') : isEdit ? t('Save changes') : t('Create listing')}</button>
        </>
      )}
    >
      <form id="apartment-form" onSubmit={submit} noValidate style={{ display: 'grid', gap: 24 }}>
        <fieldset className="apt-fieldset">
          <legend>{t('Details')}</legend>
          <div className="ys-form-grid">
            <div className="ys-field span-2">
              <label className="ys-label" htmlFor="apt-title">{t('Title')}<span className="req">*</span></label>
              <input id="apt-title" className="ys-input" value={form.title} onChange={set('title')} maxLength={200} aria-invalid={errors.title ? 'true' : undefined} placeholder={t('e.g. Modern 2-bedroom apartment in Kololo')} />
              <Err name="title" />
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-type">{t('Type')}</label>
              <select id="apt-type" className="ys-select" value={form.type} onChange={set('type')}>
                {APARTMENT_TYPES.map((tItem) => <option key={tItem.value} value={tItem.value}>{t(tItem.label)}</option>)}
              </select>
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-city">{t('City')}<span className="req">*</span></label>
              <select id="apt-city" className="ys-select" value={form.locationId} onChange={set('locationId')} aria-invalid={errors.locationId ? 'true' : undefined}>
                <option value="">{t('Choose a city')}</option>
                {cities.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <Err name="locationId" />
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-neighborhood">{t('Neighbourhood')}</label>
              <input id="apt-neighborhood" className="ys-input" value={form.neighborhood} onChange={set('neighborhood')} maxLength={120} placeholder={t('e.g. Golf, Bel-Air, Himbi')} />
            </div>
            <div className="ys-field span-2">
              <label className="ys-label" htmlFor="apt-location">{t('Address or area')}<span className="req">*</span></label>
              <input id="apt-location" className="ys-input" value={form.location} onChange={set('location')} maxLength={255} aria-invalid={errors.location ? 'true' : undefined} placeholder={t('Avenue, number, landmark')} />
              <Err name="location" />
            </div>
            <div className="ys-field span-2">
              <label className="ys-label" htmlFor="apt-description">{t('Description')}<span className="req">*</span></label>
              <textarea id="apt-description" className="ys-textarea" rows={4} value={form.description} onChange={set('description')} maxLength={5000} aria-invalid={errors.description ? 'true' : undefined} />
              <Err name="description" />
            </div>
          </div>
        </fieldset>

        <fieldset className="apt-fieldset">
          <legend>{t('Price and size')}</legend>
          <div className="ys-form-grid apt-grid-3">
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-price">{t('Rent per month')}<span className="req">*</span></label>
              <div className="ys-input-group">
                <select className="ys-select apt-currency-select" value={form.currency} onChange={set('currency')} aria-label={t('Currency')} aria-invalid={errors.currency ? 'true' : undefined}>
                  <option value="">—</option>
                  <option value="USD">USD</option>
                  <option value="CDF">CDF</option>
                </select>
                <input id="apt-price" className="ys-input apt-price-input" type="number" min="0" step={form.currency === 'USD' ? '0.01' : '1'} inputMode="decimal" value={form.price} onChange={set('price')} aria-invalid={errors.price ? 'true' : undefined} />
              </div>
              {form.price !== '' && form.currency && !errors.price && <span className="ys-help">{t('{money} / month', { money: formatMoney(form.price, form.currency) })}</span>}
              <Err name="currency" />
              <Err name="price" />
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-size">{t('Size (m²)')}</label>
              <input id="apt-size" className="ys-input" type="number" min="0" value={form.size} onChange={set('size')} />
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-minimum-rental-months">{t('Minimum months to pay')}</label>
              <input id="apt-minimum-rental-months" className="ys-input" type="number" min="1" max="24" step="1" value={form.minimumRentalMonths} onChange={set('minimumRentalMonths')} />
              <span className="ys-help">{t('Tenants may choose this term or a longer one, up to 24 months.')}</span>
              <Err name="minimumRentalMonths" />
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-floor">{t('Floor')}</label>
              <input id="apt-floor" className="ys-input" type="number" min="-5" value={form.floor} onChange={set('floor')} />
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-bed">{t('Bedrooms')}<span className="req">*</span></label>
              <input id="apt-bed" className="ys-input" type="number" min="0" max="50" value={form.bedrooms} onChange={set('bedrooms')} />
              <Err name="bedrooms" />
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-bath">{t('Bathrooms')}<span className="req">*</span></label>
              <input id="apt-bath" className="ys-input" type="number" min="0" max="50" value={form.bathrooms} onChange={set('bathrooms')} />
              <Err name="bathrooms" />
            </div>
          </div>
        </fieldset>

        <fieldset className="apt-fieldset">
          <legend>{t('Availability and visibility')}</legend>
          <div className="ys-form-grid apt-grid-3">
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-available">{t('Availability')}</label>
              <select id="apt-available" className="ys-select" value={form.available} onChange={set('available')}>
                {APARTMENT_AVAILABILITY.map((a) => <option key={a.value} value={a.value}>{t(a.label)}</option>)}
              </select>
            </div>
            {form.available === 'soon' && (
              <div className="ys-field">
                <label className="ys-label" htmlFor="apt-date">{t('Available from')}</label>
                <input id="apt-date" className="ys-input" type="date" value={form.availableDate || ''} onChange={set('availableDate')} />
              </div>
            )}
            <div className="ys-field">
              <label className="ys-label" htmlFor="apt-status">{t('Listing status')}</label>
              <select id="apt-status" className="ys-select" value={form.status} onChange={set('status')}>
                {APARTMENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{t(s.label)}</option>)}
              </select>
            </div>
            <div className="ys-field" style={{ justifyContent: 'flex-end' }}>
              <label className="ys-check" style={{ minHeight: 40 }}>
                <input type="checkbox" checked={form.featured} onChange={set('featured')} /> {t('Featured listing')}
              </label>
            </div>
          </div>
        </fieldset>

        <fieldset className="apt-fieldset">
          <legend>{t('Facilities')}</legend>
          <div className="cat-chips">
            {amenityOptions.map((name) => (
              <button type="button" key={name} className={`cat-chip${form.amenities.includes(name) ? ' on' : ''}`} onClick={() => toggleAmenity(name)} aria-pressed={form.amenities.includes(name)}>
                {name}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, maxWidth: 420 }}>
            <input className="ys-input" value={customAmenity} onChange={(e) => setCustomAmenity(e.target.value)} placeholder={t('Add another facility')} maxLength={100}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (customAmenity.trim()) { toggleAmenity(customAmenity.trim()); setCustomAmenity(''); } } }} />
            <button type="button" className="ys-btn ys-btn-secondary" onClick={() => { if (customAmenity.trim()) { toggleAmenity(customAmenity.trim()); setCustomAmenity(''); } }}>{t('Add')}</button>
          </div>
        </fieldset>

        <fieldset className="apt-fieldset">
          <legend>{t('Photos')}</legend>
          <div className="cat-gallery">
            {form.images.map((url, i) => (
              <div className="cat-gallery-item" key={url}>
                <img src={resolveImageUrl(url)} alt="" loading="lazy" />
                {i === 0 ? <span className="cat-cover">{t('Cover')}</span> : (
                  <button type="button" className="cat-remove" style={{ left: 4, right: 'auto' }} onClick={() => makeCover(url)} aria-label={t('Use as cover photo')} title={t('Use as cover')}><ArrowUp size={14} /></button>
                )}
                <button type="button" className="cat-remove" onClick={() => setForm((f) => ({ ...f, images: f.images.filter((u) => u !== url) }))} aria-label={t('Remove photo')}><X size={14} /></button>
              </div>
            ))}
            {form.images.length < 15 && (
              <label className="cat-dropzone" style={{ aspectRatio: '1 / 1', padding: 8 }} aria-busy={uploading}>
                <ImagePlus size={20} />
                <span style={{ fontSize: 12 }}>{uploading ? t('Uploading…') : t('Add photos')}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
              </label>
            )}
          </div>
          <span className="ys-help">{t('The first photo is the cover. JPG, PNG or WebP up to 5 MB each.')}</span>
          <Err name="images" />
        </fieldset>

        <fieldset className="apt-fieldset">
          <legend>{t('Landlord contact')}</legend>
          <div className="ys-form-grid apt-grid-3">
            <div className="ys-field"><label className="ys-label" htmlFor="ll-name">{t('Name')}</label><input id="ll-name" className="ys-input" value={form.landlord.name || ''} onChange={setLandlord('name')} maxLength={150} /></div>
            <div className="ys-field"><label className="ys-label" htmlFor="ll-phone">{t('Phone')}</label><input id="ll-phone" className="ys-input" type="tel" value={form.landlord.phone || ''} onChange={setLandlord('phone')} maxLength={40} /></div>
            <div className="ys-field"><label className="ys-label" htmlFor="ll-email">{t('Email')}</label><input id="ll-email" className="ys-input" type="email" value={form.landlord.email || ''} onChange={setLandlord('email')} maxLength={255} /></div>
          </div>
          <Err name="landlord" />
        </fieldset>
      </form>
    </Modal>
  );
}
