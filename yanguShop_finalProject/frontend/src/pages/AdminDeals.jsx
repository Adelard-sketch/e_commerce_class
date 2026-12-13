/*
This page lets admins manage featured deals.
AI contribution: 58%; Personal effort: 42%.
AI suggestions helped me check deal prices and date rules.
A deal must show the saving without changing the product price by mistake.
*/

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import dealService from '../services/deal.service';
import productService from '../services/product.service';
import { formatMoney } from '../utils/money';
import './AdminDeals.css';
import { useTranslation } from '../hooks/useTranslation';
import { Tag } from 'lucide-react';

export default function AdminDeals() {
  const { t, locale } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deals, setDeals] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingDeal, setEditingDeal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    product: '',
    originalPrice: '',
    dealPrice: '',
    startDate: '',
    endDate: '',
    maxQuantity: '',
    isActive: true
  });

  useEffect(() => {
    if (!user || user.role !== 'admin') navigate('/login');
  }, [user, navigate]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [dealsData, productsData] = await Promise.all([
        dealService.getDeals(),
        productService.listProducts()
      ]);
      
      setDeals(dealsData || []);
      const productList = Array.isArray(productsData) ? productsData : productsData?.data || [];
      setProducts(productList);
    } catch (err) {
      setError(t('Failed to load data'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.title.trim()) {
      setError(t('Title is required'));
      return;
    }

    if (!formData.product) {
      setError(t('Product is required'));
      return;
    }

    if (!formData.originalPrice || !formData.dealPrice) {
      setError(t('Both original price and deal price are required'));
      return;
    }

    if (Number(formData.dealPrice) >= Number(formData.originalPrice)) {
      setError(t('Deal price must be less than original price'));
      return;
    }

    if (!formData.startDate || !formData.endDate) {
      setError(t('Start date and end date are required'));
      return;
    }

    if (new Date(formData.startDate) >= new Date(formData.endDate)) {
      setError(t('End date must be after start date'));
      return;
    }

    try {
      setLoading(true);
      const dealData = {
        ...formData,
        originalPrice: Number(formData.originalPrice),
        dealPrice: Number(formData.dealPrice),
        maxQuantity: formData.maxQuantity ? Number(formData.maxQuantity) : null
      };

      if (editingDeal) {
        await dealService.updateDeal(editingDeal._id, dealData);
      } else {
        await dealService.createDeal(dealData);
      }

      await loadData();
      resetForm();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || t('Failed to save deal'));
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (deal) => {
    setEditingDeal(deal);
    setFormData({
      title: deal.title || '',
      description: deal.description || '',
      product: deal.product?._id || '',
      originalPrice: deal.originalPrice || '',
      dealPrice: deal.dealPrice || '',
      startDate: deal.startDate ? new Date(deal.startDate).toISOString().slice(0, 16) : '',
      endDate: deal.endDate ? new Date(deal.endDate).toISOString().slice(0, 16) : '',
      maxQuantity: deal.maxQuantity || '',
      isActive: deal.isActive !== false
    });
    setShowForm(true);
  };

  const handleDelete = async (dealId) => {
    try {
      await dealService.deleteDeal(dealId);
      setDeals(deals.filter(d => d._id !== dealId));
      setDeleteConfirm(null);
    } catch (err) {
      setError(t('Failed to delete deal'));
      console.error(err);
    }
  };

  const handleToggleStatus = async (dealId) => {
    try {
      const updatedDeal = await dealService.toggleDealStatus(dealId);
      setDeals(deals.map(d => d._id === dealId ? updatedDeal : d));
    } catch (err) {
      setError(t('Failed to toggle deal status'));
      console.error(err);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      product: '',
      originalPrice: '',
      dealPrice: '',
      startDate: '',
      endDate: '',
      maxQuantity: '',
      isActive: true
    });
    setEditingDeal(null);
    setShowForm(false);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDealStatus = (deal) => {
    const now = new Date();
    const start = new Date(deal.startDate);
    const end = new Date(deal.endDate);

    if (!deal.isActive) return { status: 'inactive', label: 'Inactive', color: '#6b7280' };
    if (now < start) return { status: 'upcoming', label: 'Upcoming', color: '#053262' };
    if (now > end) return { status: 'expired', label: 'Expired', color: '#b42318' };
    if (deal.maxQuantity && deal.soldQuantity >= deal.maxQuantity) {
      return { status: 'sold_out', label: 'Sold Out', color: '#ef8121' };
    }
    return { status: 'active', label: 'Active', color: '#226b20' };
  };

  if (loading && deals.length === 0) {
    return <div className="admin-loading">{t('Loading deals...')}</div>;
  }

  return (
    <div className="admin-deals">
      <div className="admin-header">
        <div>
          <h1>{t('Deal Management')}</h1>
          <p className="subtitle">{t('Manage flash deals and promotional offers')}</p>
        </div>
        <button 
          className="btn-primary"
          onClick={() => setShowForm(true)}
        >
          {t('Add New Deal')}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Deal Form */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal deal-form-modal">
            <div className="modal-header">
              <h3>{editingDeal ? t('Edit Deal') : t('Add New Deal')}</h3>
              <button className="modal-close" onClick={resetForm}>×</button>
            </div>

            <form onSubmit={handleSubmit} className="deal-form">
              <div className="form-grid">
                <div className="form-section">
                  <div className="form-row">
                    <label>{t('Deal Title *')}</label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                      placeholder={t('Flash Sale - 50% Off')}
                      required
                    />
                  </div>

                  <div className="form-row">
                    <label>{t('Description')}</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      placeholder={t('Deal description')}
                      rows={3}
                    />
                  </div>

                  <div className="form-row">
                    <label>{t('Product *')}</label>
                    <select
                      value={formData.product}
                      onChange={(e) => setFormData({...formData, product: e.target.value})}
                      required
                    >
                      <option value="">{t('Select a product')}</option>
                      {products.map(product => (
                        <option key={product._id} value={product._id}>
                          {product.name} - ${product.price}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-row-group">
                    <div className="form-row">
                      <label>{t('Original Price *')}</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.originalPrice}
                        onChange={(e) => setFormData({...formData, originalPrice: e.target.value})}
                        placeholder="99.99"
                        required
                      />
                    </div>
                    <div className="form-row">
                      <label>{t('Deal Price *')}</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.dealPrice}
                        onChange={(e) => setFormData({...formData, dealPrice: e.target.value})}
                        placeholder="49.99"
                        required
                      />
                    </div>
                  </div>

                  {formData.originalPrice && formData.dealPrice && (
                    <div className="discount-preview">
                      <span className="discount-badge">{t('{value}% OFF', { value: Math.round((1 - formData.dealPrice / formData.originalPrice) * 100) })}</span>
                    </div>
                  )}
                </div>

                <div className="form-section">
                  <div className="form-row-group">
                    <div className="form-row">
                      <label>{t('Start Date *')}</label>
                      <input
                        type="datetime-local"
                        value={formData.startDate}
                        onChange={(e) => setFormData({...formData, startDate: e.target.value})}
                        required
                      />
                    </div>
                    <div className="form-row">
                      <label>{t('End Date *')}</label>
                      <input
                        type="datetime-local"
                        value={formData.endDate}
                        onChange={(e) => setFormData({...formData, endDate: e.target.value})}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <label>{t('Max Quantity (Optional)')}</label>
                    <input
                      type="number"
                      value={formData.maxQuantity}
                      onChange={(e) => setFormData({...formData, maxQuantity: e.target.value})}
                      placeholder={t('Leave empty for unlimited')}
                    />
                    <small className="form-help">
                      {t('Leave empty for unlimited quantity')}
                    </small>
                  </div>

                  <div className="form-row">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={formData.isActive}
                        onChange={(e) => setFormData({...formData, isActive: e.target.checked})}
                      />
                      {t('Active')}
                    </label>
                  </div>
                </div>
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm}>
                  {t('Cancel')}
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? t('Saving...') : (editingDeal ? t('Update Deal') : t('Create Deal'))}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deals List */}
      <div className="deals-grid">
        {deals.map((deal) => {
          const status = getDealStatus(deal);
          return (
            <div key={deal._id} className="deal-card">
              <div className="deal-header">
                <h3>{t(deal.title)}</h3>
                <span 
                  className="status-badge" 
                  style={{ backgroundColor: status.color, color: 'white' }}
                >
                  {t(status.label)}
                </span>
              </div>

              {deal.description && (
                <p className="deal-description">{deal.description}</p>
              )}

              <div className="deal-product">
                <div className="product-info">
                  <h4>{deal.product?.name}</h4>
                  <div className="price-info">
                    <span className="original-price">{formatMoney(deal.originalPrice, deal.currency)}</span>
                    <span className="deal-price">{formatMoney(deal.dealPrice, deal.currency)}</span>
                    <span className="discount-badge">
                      -{deal.discountPercentage}%
                    </span>
                  </div>
                </div>
                {deal.product?.image && (
                  <div className="product-image">
                    <img 
                      src={productService.resolveImageUrl(deal.product.image)} 
                      alt={deal.product.name} 
                    />
                  </div>
                )}
              </div>

              <div className="deal-meta">
                <div className="date-info">
                  <span>{t('Start: {date}', { date: formatDate(deal.startDate) })}</span>
                  <span>{t('End: {date}', { date: formatDate(deal.endDate) })}</span>
                </div>
                {deal.maxQuantity && (
                  <div className="quantity-info">
                    <span>{t('Sold:')} {deal.soldQuantity || 0} / {deal.maxQuantity}</span>
                  </div>
                )}
              </div>

              <div className="deal-actions">
                <button
                  className="btn-edit"
                  onClick={() => handleEdit(deal)}
                >
                  {t('Edit')}
                </button>
                <button
                  className={`btn-toggle ${deal.isActive ? 'deactivate' : 'activate'}`}
                  onClick={() => handleToggleStatus(deal._id)}
                >
                  {deal.isActive ? t('Deactivate') : t('Activate')}
                </button>
                <button
                  className="btn-delete"
                  onClick={() => setDeleteConfirm(deal._id)}
                >
                  {t('Delete')}
                </button>
              </div>
            </div>
          );
        })}

        {deals.length === 0 && !loading && (
          <div className="empty-state">
            <div className="empty-icon"><Tag size={42} strokeWidth={1.6} aria-hidden="true" /></div>
            <h3>{t('No deals found')}</h3>
            <p>{t('Create your first deal to offer special promotions')}</p>
            <button className="btn-primary" onClick={() => setShowForm(true)}>
              {t('Add Your First Deal')}
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>{t('Delete Deal')}</h3>
            <p>{t('Are you sure you want to delete this deal? This action cannot be undone.')}</p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setDeleteConfirm(null)}>
                {t('Cancel')}
              </button>
              <button className="btn-danger" onClick={() => handleDelete(deleteConfirm)}>
                {t('Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}