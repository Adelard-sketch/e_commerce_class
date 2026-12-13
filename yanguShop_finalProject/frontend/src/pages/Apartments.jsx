/*
This page shows available rentals.
AI contribution: 77%; Personal effort: 23%.
I used AI to refine city, price, and availability search.
Good rental filters help people find a place that fits their needs.
*/

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, Search, SlidersHorizontal } from 'lucide-react';
import ApartmentCard from '../components/common/ApartmentCard';
import apartmentService from '../services/apartment.service';
import { errorMessage } from '../context/ToastContext';
import useDebounce from '../hooks/useDebounce';
import { APARTMENT_TYPES } from '../constants/catalog';
import { EmptyState, ErrorAlert, Pagination, SearchInput } from '../components/ui';
import { usePreferences } from '../context/PreferencesContext';
import { useTranslation } from '../hooks/useTranslation';
import { formatMoney } from '../utils/money';
import './Apartments.css';

const LIMIT = 12;
// Monthly rent steps for the budget filter, in the visitor's display currency.
const PRICE_STEPS = { USD: [200, 400, 700, 1000, 2000], CDF: [500000, 1000000, 2000000, 3000000, 5000000] };

const Apartments = () => {
  const { t, lang } = useTranslation();
  const { city: myCity, locations, currency } = usePreferences();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const debouncedSearch = useDebounce(search);
  const filters = {
    type: params.get('type') || '',
    city: params.get('city') || '',
    neighborhood: params.get('neighborhood') || '',
    maxPrice: params.get('maxPrice') || '',
    minBedrooms: params.get('minBedrooms') || '',
    sort: params.get('sort') || 'newest',
    page: Number(params.get('page')) || 1,
  };
  const [apartments, setApartments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: LIMIT });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const updateParam = useCallback((key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === '' || value == null) next.delete(key); else next.set(key, value);
      if (key !== 'page') next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => { updateParam('q', debouncedSearch.trim()); }, [debouncedSearch, updateParam]);

  const query = params.toString();
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const current = Object.fromEntries(new URLSearchParams(query));
      // Apartments in the visitor's city come first unless a city filter is chosen.
      const res = await apartmentService.getApartments({
        ...current,
        preferCity: current.city ? undefined : myCity || undefined,
        priceCurrency: current.maxPrice ? currency : undefined,
        limit: LIMIT,
      });
      setApartments(res.data?.apartments || []);
      setPagination(res.data?.pagination || { page: 1, pages: 1, total: 0, limit: LIMIT });
    } catch (err) {
      setApartments([]);
      setError(errorMessage(err, t('We could not load apartments right now. Please try again.')));
    } finally {
      setLoading(false);
    }
  }, [query, myCity, currency, t]);

  useEffect(() => { load(); }, [load]);

  const hasFilters = Boolean(filters.type || filters.city || filters.neighborhood || filters.maxPrice || filters.minBedrooms || debouncedSearch);
  const [neighborhood, setNeighborhood] = useState(filters.neighborhood);
  const debouncedNeighborhood = useDebounce(neighborhood);
  useEffect(() => { updateParam('neighborhood', debouncedNeighborhood.trim()); }, [debouncedNeighborhood, updateParam]);
  const cityName = locations.find((l) => l.slug === (filters.city || myCity))?.name;

  return (
    <div className="apartments-page">
      <div className="apartments-container">
        <div className="apt-list-head">
          <div>
            <h1 className="ys-page-title">{filters.city && cityName ? t('Apartments for rent in {city}', { city: cityName }) : t('Apartments for rent')}</h1>
            <p className="ys-page-sub">
              {loading ? t('Searching…') : (pagination.total === 1 ? t('1 listing available') : t('{count} listings available', { count: pagination.total }))}
              {!loading && !filters.city && cityName && <> · {t('{city} listings first', { city: cityName })}</>}
              {' · '}{t('monthly rent, with secure booking through YanguShop')}
            </p>
          </div>
        </div>

        <div className="ys-card apt-filters" role="search">
          <SearchInput value={search} onChange={setSearch} placeholder={t('Search by title or area')} icon={Search} label={t('Search apartments')} />
          <select className="ys-select" value={filters.city} onChange={(e) => updateParam('city', e.target.value)} aria-label={t('City')}>
            <option value="">{t('All cities')}</option>
            {locations.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
          </select>
          <input className="ys-input" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder={t('Neighbourhood')} aria-label={t('Neighbourhood')} />
          <select className="ys-select" value={filters.type} onChange={(e) => updateParam('type', e.target.value)} aria-label={t('Type')}>
            <option value="">{t('All types')}</option>
            {APARTMENT_TYPES.map((type) => <option key={type.value} value={type.value}>{t(type.label)}</option>)}
          </select>
          <select className="ys-select" value={filters.maxPrice} onChange={(e) => updateParam('maxPrice', e.target.value)} aria-label={t('Maximum rent')}>
            <option value="">{t('Any price')}</option>
            {PRICE_STEPS[currency].map((p) => <option key={p} value={p}>{t('Up to {amount}', { amount: formatMoney(p, currency, { lang }) })}</option>)}
          </select>
          <select className="ys-select" value={filters.minBedrooms} onChange={(e) => updateParam('minBedrooms', e.target.value)} aria-label={t('Bedrooms')}>
            <option value="">{t('Any bedrooms')}</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 1 ? t('1+ bedroom') : t('{count}+ bedrooms', { count: n })}</option>)}
          </select>
          <select className="ys-select" value={filters.sort} onChange={(e) => updateParam('sort', e.target.value === 'newest' ? '' : e.target.value)} aria-label={t('Sort by')}>
            <option value="newest">{t('Newest')}</option>
            <option value="price_asc">{t('Lowest price')}</option>
            <option value="price_desc">{t('Highest price')}</option>
          </select>
          {hasFilters && (
            <button type="button" className="ys-btn ys-btn-ghost" onClick={() => { setSearch(''); setNeighborhood(''); setParams({}, { replace: true }); }}>
              <SlidersHorizontal size={16} /> {t('Clear')}
            </button>
          )}
        </div>

        <ErrorAlert message={error} onRetry={load} />

        {loading ? (
          <div className="apartments-grid">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="ys-skeleton" style={{ height: 360, borderRadius: 14 }} />)}</div>
        ) : apartments.length === 0 && !error ? (
          <div className="ys-card">
            <EmptyState
              icon={Building2}
              title={hasFilters ? t('No apartments match your search') : t('No apartments listed yet')}
              message={hasFilters ? t('Try another city or neighbourhood, a higher budget or fewer bedrooms.') : t('New rentals are added regularly. Please check back soon.')}
              action={hasFilters && <button type="button" className="ys-btn ys-btn-secondary" onClick={() => { setSearch(''); setNeighborhood(''); setParams({}, { replace: true }); }}>{t('Clear filters')}</button>}
            />
          </div>
        ) : (
          <div className="apartments-grid">
            {apartments.map((apartment) => (
              <ApartmentCard
                key={apartment._id}
                apartment={{
                  ...apartment,
                  id: apartment._id,
                }}
              />
            ))}
          </div>
        )}

        {!loading && pagination.pages > 1 && (
          <div className="ys-card" style={{ marginTop: 24 }}>
            <Pagination {...pagination} onChange={(page) => { updateParam('page', page); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
          </div>
        )}
      </div>
    </div>
  );
};

export default Apartments;
