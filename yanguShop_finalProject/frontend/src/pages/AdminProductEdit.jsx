/*
This page lets admins create or edit catalog products.
AI contribution: 82%; Personal effort: 18%.
AI helped me review product fields, images, and price checks.
Validating product details early prevents messy listings later.
*/

import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Trash2, X } from 'lucide-react';
import productService, { resolveImageUrl } from '../services/product.service';
import { errorMessage, useToast } from '../context/ToastContext';
import { PRODUCT_CATEGORIES } from '../constants/catalog';
import { formatMoney, roundMoney } from '../utils/money';
import { usePreferences } from '../context/PreferencesContext';
import { Card, ConfirmDialog, ErrorAlert, PageHeader, PageLoader } from '../components/ui';
import './AdminCatalog.css';
import { useTranslation } from '../hooks/useTranslation';

const EMPTY = {
  name: '', sku: '', category: '', subcategory: '', shortDescription: '', description: '',
  price: '', originalPrice: '', currency: '', locations: [], stockCount: '', isActive: true, isFeatured: false,
};
const MAX_IMAGE_MB = 5;

/* Laravel returns camelCase-friendly keys for our fields, so errors map 1:1 to inputs. */
function fieldErrors(err) {
  const errors = err?.response?.data?.errors || {};
  return Object.fromEntries(Object.entries(errors).map(([key, messages]) => [key.split('.')[0], messages[0]]));
}

export default function AdminProductEdit() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { notify } = useToast();
  const { locations: cities } = usePreferences();

  const [form, setForm] = useState(EMPTY);
  const [currentImage, setCurrentImage] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [gallery, setGallery] = useState([]);       // existing image URLs
  const [newGallery, setNewGallery] = useState([]); // File objects to upload
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    (async () => {
      try {
        const p = await productService.getProduct(id);
        if (cancelled) return;
        setForm({
          name: p.name || '', sku: p.sku || '', category: p.category || '', subcategory: p.subcategory || '',
          shortDescription: p.shortDescription || '', description: p.description || '',
          price: p.price ?? '', originalPrice: p.originalPrice ?? '', stockCount: p.stockCount ?? p.stock ?? '',
          currency: p.currency || '', locations: (p.locations || []).map((l) => l._id || l.id),
          isActive: p.isActive !== false, isFeatured: Boolean(p.isFeatured),
        });
        setCurrentImage(p.image || '');
        setGallery(Array.isArray(p.images) ? p.images.filter(Boolean) : []);
      } catch (err) {
        if (!cancelled) setFormError(errorMessage(err, t('Could not load this product.')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, isEdit]);

  const imagePreview = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : resolveImageUrl(currentImage)), [imageFile, currentImage]);
  const galleryPreviews = useMemo(() => newGallery.map((f) => URL.createObjectURL(f)), [newGallery]);
  useEffect(() => () => { if (imageFile && imagePreview) URL.revokeObjectURL(imagePreview); }, [imageFile, imagePreview]);
  useEffect(() => () => galleryPreviews.forEach((u) => URL.revokeObjectURL(u)), [galleryPreviews]);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };

  const pickImage = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErrors((x) => ({ ...x, image: 'Please choose an image file (JPG, PNG or WebP).' }));
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return setErrors((x) => ({ ...x, image: `Images must be ${MAX_IMAGE_MB} MB or smaller.` }));
    setErrors((x) => ({ ...x, image: undefined }));
    setImageFile(file);
  };

  const addGallery = (files) => {
    const valid = Array.from(files || []).filter((f) => f.type.startsWith('image/') && f.size <= MAX_IMAGE_MB * 1024 * 1024);
    if (valid.length < (files?.length || 0)) notify(t('Some files were skipped. Only images up to {MAXIMAGEMB} MB are accepted.', { MAXIMAGEMB: MAX_IMAGE_MB }), 'error');
    setNewGallery((list) => [...list, ...valid].slice(0, 8));
  };

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Enter a product name (at least 2 characters).';
    if (!form.category) e.category = 'Choose a category.';
    if (!isEdit && !imageFile) e.image = 'Choose a main product image.';
    if (!form.currency) e.currency = 'Choose the currency of this price (CDF or USD).';
    if (form.price === '' || Number(form.price) < 0 || Number.isNaN(Number(form.price))) e.price = 'Enter a valid price.';
    else if (form.currency === 'CDF' && !Number.isInteger(Number(form.price))) e.price = 'Prices in CDF have no decimals.';
    if (!form.locations.length) e.locations = 'Choose at least one city where this product can be delivered.';
    if (form.originalPrice !== '' && Number(form.originalPrice) < Number(form.price)) e.originalPrice = 'The original price should be higher than the selling price.';
    if (form.stockCount !== '' && (!Number.isInteger(Number(form.stockCount)) || Number(form.stockCount) < 0)) e.stockCount = 'Stock must be a whole number, 0 or more.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('category', form.category);
      fd.append('currency', form.currency);
      fd.append('price', String(roundMoney(form.price, form.currency)));
      fd.append('originalPrice', form.originalPrice === '' ? '' : String(roundMoney(form.originalPrice, form.currency)));
      fd.append('locations', JSON.stringify(form.locations));
      fd.append('stockCount', String(form.stockCount === '' ? 0 : Number(form.stockCount)));
      fd.append('sku', form.sku.trim());
      fd.append('subcategory', form.subcategory.trim());
      fd.append('shortDescription', form.shortDescription.trim());
      fd.append('description', form.description.trim());
      fd.append('isActive', form.isActive ? '1' : '0');
      fd.append('isFeatured', form.isFeatured ? '1' : '0');
      fd.append('images', JSON.stringify(gallery));
      if (imageFile) {
        fd.append('image', imageFile, imageFile.name);
      }
      newGallery.forEach((file) => fd.append('gallery[]', file));

      if (isEdit) await productService.updateProduct(id, fd);
      else await productService.createProduct(fd);
      notify(isEdit ? t('Product updated.') : t('Product created.'), 'success');
      navigate('/admin/products');
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err, t('Could not {value} the product.', { value: isEdit ? 'update' : 'create' })));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await productService.deleteProduct(id);
      notify(t('Product deleted.'), 'success');
      navigate('/admin/products');
    } catch (err) {
      notify(errorMessage(err, t('Could not delete the product.')), 'error');
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label={t('Loading product…')} />;

  const Err = ({ name }) => (errors[name] ? <span className="ys-error-text" id={`${name}-error`}>{errors[name]}</span> : null);
  const inv = (name) => ({ 'aria-invalid': errors[name] ? 'true' : undefined, 'aria-describedby': errors[name] ? `${name}-error` : undefined });

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        title={isEdit ? t('Edit product') : t('Add product')}
        subtitle={isEdit ? form.name : t('Fill in the details customers will see in the shop.')}
        actions={<Link to="/admin/products" className="ys-btn ys-btn-ghost"><ArrowLeft size={16} /> {t('Back to products')}</Link>}
      />

      {formError && <div style={{ marginBottom: 16 }}><ErrorAlert message={formError} /></div>}

      <div className="cat-form">
        <div className="cat-form-main">
          <Card title={t('Product details')}>
            <div className="ys-form-grid">
              <div className="ys-field span-2">
                <label className="ys-label" htmlFor="name">{t('Name')}<span className="req">*</span></label>
                <input id="name" className="ys-input" value={form.name} onChange={set('name')} maxLength={200} {...inv('name')} />
                <Err name="name" />
              </div>
              <div className="ys-field">
                <label className="ys-label" htmlFor="category">{t('Category')}<span className="req">*</span></label>
                <select id="category" className="ys-select" value={form.category} onChange={set('category')} {...inv('category')}>
                  <option value="">{t('Choose a category')}</option>
                  {PRODUCT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{t(c.label)}</option>)}
                  {form.category && !PRODUCT_CATEGORIES.some((c) => c.value === form.category) && <option value={form.category}>{form.category}</option>}
                </select>
                <Err name="category" />
              </div>
              <div className="ys-field">
                <label className="ys-label" htmlFor="subcategory">{t('Subcategory')}</label>
                <input id="subcategory" className="ys-input" value={form.subcategory} onChange={set('subcategory')} maxLength={100} placeholder={t('e.g. Sneakers')} />
              </div>
              <div className="ys-field span-2">
                <label className="ys-label" htmlFor="shortDescription">{t('Short description')}</label>
                <input id="shortDescription" className="ys-input" value={form.shortDescription} onChange={set('shortDescription')} maxLength={500} placeholder={t('One line shown on product cards')} />
              </div>
              <div className="ys-field span-2">
                <label className="ys-label" htmlFor="description">{t('Description')}</label>
                <textarea id="description" className="ys-textarea" rows={6} value={form.description} onChange={set('description')} maxLength={5000} {...inv('description')} />
                <span className="ys-help">{form.description.length}/5000</span>
                <Err name="description" />
              </div>
            </div>
          </Card>

          <Card title={t('Pricing and inventory')} subtitle={t('Each product has one price in its own currency (CDF or USD). Customers see an approximate conversion; the exact conversion is shown at checkout.')}>
            <div className="ys-form-grid">
              <div className="ys-field span-2">
                <span className="ys-label" id="currency-label">{t('Currency')}<span className="req">*</span></span>
                <div className="ys-seg ys-seg-lg" role="radiogroup" aria-labelledby="currency-label">
                  {['USD', 'CDF'].map((code) => (
                    <button key={code} type="button" role="radio" aria-checked={form.currency === code} className={form.currency === code ? 'active' : ''} onClick={() => { setForm((f) => ({ ...f, currency: code })); setErrors((x) => ({ ...x, currency: undefined })); }}>
                      {code === 'USD' ? t('USD · US dollar') : t('CDF · Congolese franc')}
                    </button>
                  ))}
                </div>
                {isEdit && form.currency && <span className="ys-help">{t('Changing the currency does not convert the amount: enter the price in the new currency.')}</span>}
                <Err name="currency" />
              </div>
              <div className="ys-field">
                <label className="ys-label" htmlFor="price">{t('Selling price')}<span className="req">*</span></label>
                <div className="ys-input-group">
                  <span className="ys-input-prefix">{form.currency || '—'}</span>
                  <input id="price" className="ys-input has-prefix" type="number" inputMode="decimal" min="0" step={form.currency === 'USD' ? '0.01' : '1'} value={form.price} onChange={set('price')} {...inv('price')} />
                </div>
                {form.price !== '' && form.currency && !errors.price && <span className="ys-help">{formatMoney(form.price, form.currency)}</span>}
                <Err name="price" />
              </div>
              <div className="ys-field">
                <label className="ys-label" htmlFor="originalPrice">{t('Original price')}</label>
                <div className="ys-input-group">
                  <span className="ys-input-prefix">{form.currency || '—'}</span>
                  <input id="originalPrice" className="ys-input has-prefix" type="number" inputMode="decimal" min="0" step={form.currency === 'USD' ? '0.01' : '1'} value={form.originalPrice} onChange={set('originalPrice')} {...inv('originalPrice')} />
                </div>
                <span className="ys-help">{t('Optional. Shows a discount when higher than the selling price.')}</span>
                <Err name="originalPrice" />
              </div>
              <div className="ys-field">
                <label className="ys-label" htmlFor="stockCount">{t('Units in stock')}</label>
                <input id="stockCount" className="ys-input" type="number" inputMode="numeric" min="0" step="1" value={form.stockCount} onChange={set('stockCount')} {...inv('stockCount')} />
                <Err name="stockCount" />
              </div>
              <div className="ys-field">
                <label className="ys-label" htmlFor="sku">SKU</label>
                <input id="sku" className="ys-input" value={form.sku} onChange={set('sku')} maxLength={100} placeholder={t('Optional stock code')} {...inv('sku')} />
                <Err name="sku" />
              </div>
            </div>
          </Card>

          <Card title={t('Gallery')} subtitle={t('Extra photos shown on the product page (up to 8).')}>
            <div className="cat-gallery">
              {gallery.map((url) => (
                <div className="cat-gallery-item" key={url}>
                  <img src={resolveImageUrl(url)} alt="" loading="lazy" />
                  <button type="button" className="cat-remove" onClick={() => setGallery((g) => g.filter((x) => x !== url))} aria-label={t('Remove image')}><X size={14} /></button>
                </div>
              ))}
              {galleryPreviews.map((url, i) => (
                <div className="cat-gallery-item" key={url}>
                  <img src={url} alt="" />
                  <button type="button" className="cat-remove" onClick={() => setNewGallery((g) => g.filter((_, j) => j !== i))} aria-label={t('Remove image')}><X size={14} /></button>
                </div>
              ))}
              {gallery.length + newGallery.length < 8 && (
                <label className="cat-dropzone" style={{ aspectRatio: '1 / 1', padding: 8 }}>
                  <ImagePlus size={20} />
                  <span style={{ fontSize: 12 }}>{t('Add photos')}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { addGallery(e.target.files); e.target.value = ''; }} />
                </label>
              )}
            </div>
            <Err name="gallery" />
          </Card>
        </div>

        <div className="cat-form-side">
          <Card title={t('Main image')}>
            <div style={{ display: 'grid', gap: 12 }}>
              {imagePreview && (
                <div className="cat-preview"><img src={imagePreview} alt={t('Product preview')} /></div>
              )}
              <label className="cat-dropzone">
                <ImagePlus size={22} />
                <span>{imagePreview ? t('Replace image') : t('Upload an image')}</span>
                <span className="ys-help">{t('JPG, PNG or WebP, up to {MAXIMAGEMB} MB', { MAXIMAGEMB: MAX_IMAGE_MB })}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pickImage(e.target.files?.[0])} />
              </label>
              <Err name="image" />
            </div>
          </Card>

          <Card title={t('Cities')} subtitle={t('Where this product can be ordered and delivered.')}>
            <div style={{ display: 'grid', gap: 10 }} role="group" aria-label={t('Cities')}>
              {cities.map((c) => (
                <label key={c._id} className="ys-check">
                  <input
                    type="checkbox"
                    checked={form.locations.includes(c._id)}
                    onChange={(e) => {
                      const on = e.target.checked;
                      setForm((f) => ({ ...f, locations: on ? [...f.locations, c._id] : f.locations.filter((x) => x !== c._id) }));
                      setErrors((x) => ({ ...x, locations: undefined }));
                    }}
                  />
                  {c.name}
                </label>
              ))}
              {!cities.length && <p className="ys-help">{t('No cities yet. Add them under Cities.')}</p>}
              <Err name="locations" />
            </div>
          </Card>

          <Card title={t('Visibility')}>
            <div style={{ display: 'grid', gap: 14 }}>
              <label className="cat-switch" style={{ fontSize: 14 }}>
                <input type="checkbox" checked={form.isActive} onChange={set('isActive')} />
                <span className="cat-switch-track" aria-hidden="true" />
                <span>{form.isActive ? t('Active: visible in the shop') : t('Inactive: hidden from the shop')}</span>
              </label>
              <label className="ys-check">
                <input type="checkbox" checked={form.isFeatured} onChange={set('isFeatured')} />
                {t('Feature on the home page')}
              </label>
            </div>
          </Card>

          {isEdit && (
            <Card title={t('Danger zone')}>
              <p className="ys-muted" style={{ margin: '0 0 12px', fontSize: 13 }}>{t('Deleting removes the product permanently. Deactivate it instead if you may sell it again.')}</p>
              <button type="button" className="ys-btn ys-btn-danger-outline ys-btn-block" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> {t('Delete product')}</button>
            </Card>
          )}
        </div>
      </div>

      <div className="cat-form-actions">
        <Link to="/admin/products" className="ys-btn ys-btn-secondary">{t('Cancel')}</Link>
        <button type="submit" className="ys-btn ys-btn-primary" disabled={saving}>{saving ? t('Saving…') : isEdit ? t('Save changes') : t('Create product')}</button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t('Delete product?')}
        message={t('"{name}" will be permanently removed from the shop.', { name: form.name })}
        confirmLabel={t('Delete product')}
        busy={saving}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  );
}
