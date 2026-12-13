/*
This page lets admins search and manage catalog products.
AI contribution: 74%; Personal effort: 26%.
I worked with AI on catalog search and admin filters.
Useful filters save time when the product list grows.
*/

import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Package, Plus, Pencil, Trash2, Star, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import productService, { resolveImageUrl } from '../services/product.service';
import { formatMoney } from '../utils/money';
import { usePreferences } from '../context/PreferencesContext';
import useDebounce from '../hooks/useDebounce';
import { errorMessage, useToast } from '../context/ToastContext';
import { PRODUCT_CATEGORIES, categoryLabel, LOW_STOCK_THRESHOLD } from '../constants/catalog';
import {
  Card, ConfirmDialog, EmptyState, ErrorAlert, PageHeader, Pagination, SearchInput, SkeletonRows, StatCard, StatusBadge,
} from '../components/ui';
import './AdminCatalog.css';
import { useTranslation } from '../hooks/useTranslation';
import { t as tr } from '../i18n/config';

const LIMIT = 20;

function stockBadge(stock) {
  if (stock <= 0) return <StatusBadge status="out_of_stock" label={tr('Out of stock')} />;
  if (stock <= LOW_STOCK_THRESHOLD) return <StatusBadge status="low_stock" label={tr('Low · {stock}', { stock: stock })} />;
  return <StatusBadge status="in_stock" label={tr('{stock} in stock', { stock: stock })} />;
}

export default function AdminProductList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: LIMIT });
  const [urlParams] = useSearchParams();
  const { locations } = usePreferences();
  const [filters, setFilters] = useState({ category: 'all', status: 'all', stock: 'all', sort: 'newest', location: urlParams.get('location') || '', currency: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const debouncedSearch = useDebounce(search);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await productService.adminListProducts({ ...filters, location: filters.location || undefined, currency: filters.currency || undefined, search: debouncedSearch.trim() || undefined, page, limit: LIMIT });
      setProducts(res.data || []);
      setPagination(res.pagination || { page: 1, pages: 1, total: 0, limit: LIMIT });
      setSummary(res.summary || null);
    } catch (err) {
      setError(errorMessage(err, t('Could not load products.')));
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [filters, debouncedSearch]);

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const toggleActive = async (product) => {
    setBusyId(product._id);
    try {
      const updated = await productService.toggleProduct(product._id);
      setProducts((list) => list.map((p) => (p._id === updated._id ? updated : p)));
      setSummary((s) => s && ({ ...s, active: s.active + (updated.isActive ? 1 : -1), inactive: s.inactive + (updated.isActive ? -1 : 1) }));
      notify(t('{name} is now {value}.', { name: updated.name, value: updated.isActive ? 'active and visible in the shop' : 'inactive and hidden from the shop' }), 'success');
    } catch (err) {
      notify(errorMessage(err, t('Could not change the product status.')), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    setBusyId(toDelete._id);
    try {
      await productService.deleteProduct(toDelete._id);
      notify(t('{name} was deleted.', { name: toDelete.name }), 'success');
      setToDelete(null);
      load();
    } catch (err) {
      notify(errorMessage(err, t('Could not delete the product.')), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const hasFilters = debouncedSearch || filters.category !== 'all' || filters.status !== 'all' || filters.stock !== 'all' || filters.location || filters.currency;

  return (
    <div>
      <PageHeader
        title={t('Products')}
        subtitle={t('Add, edit and manage everything sold in the shop.')}
        actions={<Link to="/admin/products/new" className="ys-btn ys-btn-primary"><Plus size={16} /> {t('Add product')}</Link>}
      />

      <div className="ys-stats">
        <StatCard icon={Package} label={t('Total products')} value={summary ? summary.total : '…'} hint={summary ? t('{active} active · {inactive} inactive', { active: summary.active, inactive: summary.inactive }) : ' '} />
        <StatCard icon={CheckCircle2} tone="green" label={t('Active')} value={summary ? summary.active : '…'} hint={t('Visible in the shop')} />
        <StatCard icon={AlertTriangle} tone="orange" label={t('Low stock')} value={summary ? summary.lowStock : '…'} hint={t('{LOWSTOCKTHRESHOLD} or fewer left', { LOWSTOCKTHRESHOLD: LOW_STOCK_THRESHOLD })} />
        <StatCard icon={XCircle} tone="purple" label={t('Out of stock')} value={summary ? summary.outOfStock : '…'} hint={t('Cannot be ordered')} />
      </div>

      <Card bodyClassName={null}>
        <div className="ys-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder={t('Search by name or SKU')} icon={Search} />
          <select className="ys-select" value={filters.category} onChange={setFilter('category')} aria-label={t('Category')}>
            <option value="all">{t('All categories')}</option>
            {PRODUCT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{t(c.label)}</option>)}
          </select>
          <select className="ys-select" value={filters.status} onChange={setFilter('status')} aria-label={t('Status')}>
            <option value="all">{t('Any status')}</option>
            <option value="active">{t('Active')}</option>
            <option value="inactive">{t('Inactive')}</option>
          </select>
          <select className="ys-select" value={filters.stock} onChange={setFilter('stock')} aria-label={t('Stock')}>
            <option value="all">{t('Any stock')}</option>
            <option value="in">{t('In stock')}</option>
            <option value="low">{t('Low stock')}</option>
            <option value="out">{t('Out of stock')}</option>
          </select>
          <select className="ys-select" value={filters.location} onChange={setFilter('location')} aria-label={t('City')}>
            <option value="">{t('All cities')}</option>
            {locations.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
            <option value="none">{t('No city assigned')}</option>
          </select>
          <select className="ys-select" value={filters.currency} onChange={setFilter('currency')} aria-label={t('Currency')}>
            <option value="">{t('Any currency')}</option>
            <option value="USD">USD</option>
            <option value="CDF">CDF</option>
          </select>
          <select className="ys-select" value={filters.sort} onChange={setFilter('sort')} aria-label={t('Sort by')}>
            <option value="newest">{t('Newest first')}</option>
            <option value="oldest">{t('Oldest first')}</option>
            <option value="name_asc">{t('Name A–Z')}</option>
            <option value="name_desc">{t('Name Z–A')}</option>
            <option value="price_asc">{t('Price: low to high')}</option>
            <option value="price_desc">{t('Price: high to low')}</option>
            <option value="stock_asc">{t('Stock: lowest first')}</option>
          </select>
        </div>

        <div style={{ padding: error ? 16 : 0 }}><ErrorAlert message={error} onRetry={load} /></div>

        {loading ? <SkeletonRows rows={6} height={52} /> : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title={hasFilters ? t('No products match your filters') : t('No products yet')}
            message={hasFilters ? t('Try a different search term or clear the filters.') : t('Add your first product to start selling.')}
            action={!hasFilters && <Link to="/admin/products/new" className="ys-btn ys-btn-primary"><Plus size={16} /> {t('Add product')}</Link>}
          />
        ) : (
          <div className="ys-table-wrap">
            <table className="ys-table responsive">
              <thead>
                <tr>
                  <th>{t('Product')}</th><th>{t('Category')}</th><th className="num">{t('Price')}</th><th>{t('Stock')}</th><th>{t('Status')}</th>
                  <th className="actions"><span className="ys-sr-only">{t('Actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id} className={p.isActive ? '' : 'cat-row-inactive'}>
                    <td className="ys-td-main">
                      <div className="ys-cell-main">
                        {p.image ? <img className="ys-thumb" src={resolveImageUrl(p.image)} alt="" loading="lazy" /> : <span className="ys-thumb cat-thumb-empty"><Package size={18} /></span>}
                        <div style={{ minWidth: 0 }}>
                          <p className="ys-cell-title">
                            {p.name} {p.isFeatured && <Star size={13} className="cat-star" aria-label={t('Featured')} />}
                          </p>
                          <p className="ys-cell-sub">{p.sku ? `SKU ${p.sku}` : t('No SKU')}</p>
                        </div>
                      </div>
                    </td>
                    <td data-label={t('Category')}>{t(categoryLabel(p.category))}</td>
                    <td data-label={t('Price')} className="num">
                      <strong>{formatMoney(p.price, p.currency)}</strong>
                      {p.originalPrice > p.price && <p className="ys-cell-sub" style={{ textDecoration: 'line-through' }}>{formatMoney(p.originalPrice, p.currency)}</p>}
                      <p className="ys-cell-sub">{(p.locations || []).map((l) => l.name).join(', ') || t('No city')}</p>
                    </td>
                    <td data-label={t('Stock')}>{stockBadge(Number(p.stockCount ?? p.stock) || 0)}</td>
                    <td data-label={t('Status')}>
                      <label className="cat-switch" title={p.isActive ? t('Deactivate') : t('Activate')}>
                        <input type="checkbox" checked={Boolean(p.isActive)} onChange={() => toggleActive(p)} disabled={busyId === p._id} />
                        <span className="cat-switch-track" aria-hidden="true" />
                        <span>{p.isActive ? t('Active') : t('Inactive')}</span>
                      </label>
                    </td>
                    <td className="actions">
                      <button type="button" className="ys-icon-btn" onClick={() => navigate(`/admin/products/${p._id}/edit`)} aria-label={t('Edit {name}', { name: p.name })} title={t('Edit')}><Pencil size={16} /></button>
                      <button type="button" className="ys-icon-btn danger" onClick={() => setToDelete(p)} aria-label={t('Delete {name}', { name: p.name })} title={t('Delete')}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pagination} onChange={setPage} />
      </Card>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t('Delete product?')}
        message={toDelete ? t('"{name}" will be permanently removed from the shop. Past orders keep their own copy of the item. To hide it temporarily, deactivate it instead.', { name: toDelete.name }) : ''}
        confirmLabel={t('Delete product')}
        busy={busyId === toDelete?._id}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
