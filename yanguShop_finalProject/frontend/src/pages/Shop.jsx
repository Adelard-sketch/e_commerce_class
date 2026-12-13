/*
This page lets visitors browse and filter products.
AI contribution: 78%; Personal effort: 22%.
With AI, I connected catalog search to category browsing.
Search and category filters should work together, not compete.
*/

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageSearch, Search, SlidersHorizontal } from 'lucide-react';
import ProductCard from '../components/common/ProductCard';
import productService from '../services/product.service';
import { PRODUCT_CATEGORIES, categoryLabel } from '../constants/catalog';
import useDebounce from '../hooks/useDebounce';
import { errorMessage } from '../context/ToastContext';
import { EmptyState, ErrorAlert, Pagination, SearchInput } from '../components/ui';
import { usePreferences } from '../context/PreferencesContext';
import { useTranslation } from '../hooks/useTranslation';
import { formatMoney } from '../utils/money';
import './Home.css';
import './Shop.css';

const LIMIT = 24;
// Budget ranges in the visitor's display currency (products priced in the other currency are
// compared through the published exchange rate on the server).
const PRICE_RANGES = {
  USD: ['0-25', '25-100', '100-500', '500-'],
  CDF: ['0-50000', '50000-250000', '250000-1000000', '1000000-'],
};

/* Product catalogue used by /shop and /search. Filters live in the URL so results can be
 * shared and survive refreshes; filtering, sorting and pagination happen on the server. */
export default function Shop() {
  const { t, lang } = useTranslation();
  const { city, cityInfo, currency } = usePreferences();
  const [params, setParams] = useSearchParams();
  const onlyAvailable = params.get('available') === '1';
  const [search, setSearch] = useState(params.get('query') || params.get('q') || '');
  const debouncedSearch = useDebounce(search);
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const price = params.get('price') || '';
  const page = Number(params.get('page')) || 1;

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: LIMIT });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const update = useCallback((key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (key === 'query') next.delete('q');
      if (!value || value === 'all') next.delete(key); else next.set(key, value);
      if (key !== 'page') next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  // Keep the box in sync when the header search changes the URL.
  useEffect(() => { setSearch(params.get('query') || params.get('q') || ''); }, [params]);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  useEffect(() => {
    const current = paramsRef.current.get('query') || paramsRef.current.get('q') || '';
    if (debouncedSearch.trim() !== current) update('query', debouncedSearch.trim());
  }, [debouncedSearch, update]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [minPrice, maxPrice] = price.split('-');
    try {
      const res = await productService.listProducts({
        page, limit: LIMIT, sort,
        ...(category && { category }),
        ...((params.get('query') || params.get('q')) && { search: params.get('query') || params.get('q') }),
        ...(minPrice && { minPrice }),
        ...(maxPrice && { maxPrice }),
        ...(price && { priceCurrency: currency }),
        // Products available in the visitor's city are listed first (or exclusively).
        ...(city && { location: city }),
        ...(city && onlyAvailable && { onlyAvailable: 1 }),
      });
      setProducts(res?.data || []);
      setPagination(res?.pagination || { page: 1, pages: 1, total: 0, limit: LIMIT });
    } catch (err) {
      setProducts([]);
      setError(errorMessage(err, t('We could not load products right now. Please try again.')));
    } finally {
      setLoading(false);
    }
  }, [page, sort, category, price, params, city, onlyAvailable, currency, t]);

  useEffect(() => { load(); }, [load]);

  const term = params.get('query') || params.get('q');
  const hasFilters = Boolean(category || price || term || onlyAvailable);
  const title = term ? t('Results for "{term}"', { term }) : category ? t(categoryLabel(category)) : t('All products');
  const money = (v) => formatMoney(v, currency, { lang });
  const rangeLabel = (range) => {
    const [min, max] = range.split('-');
    if (!max) return t('Over {amount}', { amount: money(min) });
    if (Number(min) === 0) return t('Under {amount}', { amount: money(max) });
    return `${money(min)} – ${money(max)}`;
  };

  return (
    <div className="shop-page ys-container">
      <div className="shop-head">
        <h1 className="ys-page-title">{title}</h1>
        <p className="ys-page-sub">
          {loading ? t('Loading products…') : (pagination.total === 1 ? t('1 product') : t('{count} products', { count: pagination.total }))}
          {cityInfo && !loading && <> · {onlyAvailable ? t('available in {city}', { city: cityInfo.name }) : t('products available in {city} first', { city: cityInfo.name })}</>}
        </p>
      </div>

      <div className="shop-categories" role="tablist" aria-label={t('Categories')}>
        <button type="button" role="tab" aria-selected={!category} className={`cat-chip${!category ? ' on' : ''}`} onClick={() => update('category', '')}>{t('All')}</button>
        {PRODUCT_CATEGORIES.map((c) => (
          <button type="button" role="tab" key={c.value} aria-selected={category === c.value} className={`cat-chip${category === c.value ? ' on' : ''}`} onClick={() => update('category', c.value)}>
            {t(c.label)}
          </button>
        ))}
      </div>

      <div className="ys-card shop-filters" role="search">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search products')} icon={Search} label={t('Search products')} />
        <select className="ys-select" value={price} onChange={(e) => update('price', e.target.value)} aria-label={t('Price range')}>
          <option value="">{t('Any price')}</option>
          {PRICE_RANGES[currency].map((r) => <option key={r} value={r}>{rangeLabel(r)}</option>)}
        </select>
        <select className="ys-select" value={sort} onChange={(e) => update('sort', e.target.value === 'newest' ? '' : e.target.value)} aria-label={t('Sort by')}>
          <option value="newest">{t('Newest')}</option>
          <option value="price_asc">{t('Price: low to high')}</option>
          <option value="price_desc">{t('Price: high to low')}</option>
          <option value="name_asc">{t('Name A–Z')}</option>
        </select>
        {cityInfo && (
          <label className="shop-available">
            <input type="checkbox" checked={onlyAvailable} onChange={(e) => update('available', e.target.checked ? '1' : '')} />
            <span>{t('Only available in {city}', { city: cityInfo.name })}</span>
          </label>
        )}
        {hasFilters && (
          <button type="button" className="ys-btn ys-btn-ghost" onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>
            <SlidersHorizontal size={16} /> {t('Clear filters')}
          </button>
        )}
      </div>

      <ErrorAlert message={error} onRetry={load} />

      {loading ? (
        <div className="store-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="ys-skeleton" style={{ height: 320, borderRadius: 14 }} />)}</div>
      ) : products.length === 0 && !error ? (
        <div className="ys-card">
          <EmptyState
            icon={PackageSearch}
            title={t('No products found')}
            message={hasFilters ? t('Try a different search term, category, price range or city.') : t('New products are added regularly. Please check back soon.')}
            action={hasFilters && <button type="button" className="ys-btn ys-btn-secondary" onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>{t('Clear filters')}</button>}
          />
        </div>
      ) : (
        <div className="store-grid">
          {products.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}

      {!loading && pagination.pages > 1 && (
        <div className="ys-card" style={{ marginTop: 24 }}>
          <Pagination {...pagination} onChange={(n) => { update('page', String(n)); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </div>
      )}
    </div>
  );
}
