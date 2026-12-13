/*
This page lets admins create and manage storefront banners.
AI contribution: 19%; Personal effort: 81%.
AI helped me keep banner setup focused on its key fields.
A small edit can change how the whole storefront feels.
*/

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import bannerService from '../services/banner.service';
import './AdminBanners.css';
import { useTranslation } from '../hooks/useTranslation';
import { Image as ImageIcon } from 'lucide-react';

export default function AdminBanners() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    subtitle: '',
    description: '',
    buttonText: 'Shop Now',
    buttonLink: '/shop',
    position: 'center',
    category: '',
    isActive: true
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  useEffect(() => {
    if (!user || user.role !== 'admin') navigate('/login');
  }, [user, navigate]);

  useEffect(() => {
    loadBanners();
  }, []);

  const loadBanners = async () => {
    try {
      setLoading(true);
      const data = await bannerService.getBanners();
      setBanners(data || []);
    } catch (err) {
      setError(t('Failed to load banners'));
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

    if (!editingBanner && !imageFile) {
      setError(t('Image is required for new banners'));
      return;
    }

    try {
      setLoading(true);
      const fd = new FormData();
      
      Object.keys(formData).forEach(key => {
        if (formData[key] !== null && formData[key] !== undefined) {
          fd.append(key, formData[key]);
        }
      });

      if (imageFile) {
        fd.append('image', imageFile);
      }

      if (editingBanner) {
        await bannerService.updateBanner(editingBanner._id, fd);
      } else {
        await bannerService.createBanner(fd);
      }

      await loadBanners();
      resetForm();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || t('Failed to save banner'));
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (banner) => {
    setEditingBanner(banner);
    setFormData({
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      description: banner.description || '',
      buttonText: banner.buttonText || 'Shop Now',
      buttonLink: banner.buttonLink || '/shop',
      position: banner.position || 'center',
      category: banner.category || '',
      isActive: banner.isActive !== false
    });
    setImagePreview(banner.image ? bannerService.resolveImageUrl(banner.image) : null);
    setShowForm(true);
  };

  const handleDelete = async (bannerId) => {
    try {
      await bannerService.deleteBanner(bannerId);
      setBanners(banners.filter(b => b._id !== bannerId));
      setDeleteConfirm(null);
    } catch (err) {
      setError(t('Failed to delete banner'));
      console.error(err);
    }
  };

  const handleToggleStatus = async (bannerId) => {
    try {
      const updatedBanner = await bannerService.toggleBannerStatus(bannerId);
      setBanners(banners.map(b => b._id === bannerId ? updatedBanner : b));
    } catch (err) {
      setError(t('Failed to toggle banner status'));
      console.error(err);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      subtitle: '',
      description: '',
      buttonText: 'Shop Now',
      buttonLink: '/shop',
      position: 'center',
      category: '',
      isActive: true
    });
    setImageFile(null);
    setImagePreview(null);
    setEditingBanner(null);
    setShowForm(false);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (e) => setImagePreview(e.target.result);
      reader.readAsDataURL(file);
    }
  };

  if (loading && banners.length === 0) {
    return <div className="admin-loading">{t('Loading banners...')}</div>;
  }

  return (
    <div className="admin-banners">
      <div className="admin-header">
        <div>
          <h1>{t('Banner Management')}</h1>
          <p className="subtitle">{t('Manage homepage banners and promotional content')}</p>
        </div>
        <button 
          className="btn-primary"
          onClick={() => setShowForm(true)}
        >
          {t('Add New Banner')}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Banner Form */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal banner-form-modal">
            <div className="modal-header">
              <h3>{editingBanner ? t('Edit Banner') : t('Add New Banner')}</h3>
              <button className="modal-close" onClick={resetForm}>×</button>
            </div>

            <form onSubmit={handleSubmit} className="banner-form">
              <div className="form-grid">
                <div className="form-section">
                  <div className="form-row">
                    <label>{t('Title *')}</label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                      placeholder={t('Banner title')}
                      required
                    />
                  </div>

                  <div className="form-row">
                    <label>{t('Subtitle')}</label>
                    <input
                      type="text"
                      value={formData.subtitle}
                      onChange={(e) => setFormData({...formData, subtitle: e.target.value})}
                      placeholder={t('Banner subtitle')}
                    />
                  </div>

                  <div className="form-row">
                    <label>{t('Description')}</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      placeholder={t('Banner description')}
                      rows={3}
                    />
                  </div>

                  <div className="form-row-group">
                    <div className="form-row">
                      <label>{t('Button Text')}</label>
                      <input
                        type="text"
                        value={formData.buttonText}
                        onChange={(e) => setFormData({...formData, buttonText: e.target.value})}
                        placeholder={t('Shop Now')}
                      />
                    </div>
                    <div className="form-row">
                      <label>{t('Button Link')}</label>
                      <input
                        type="text"
                        value={formData.buttonLink}
                        onChange={(e) => setFormData({...formData, buttonLink: e.target.value})}
                        placeholder="/shop"
                      />
                    </div>
                  </div>

                  <div className="form-row-group">
                    <div className="form-row">
                      <label>{t('Position')}</label>
                      <select
                        value={formData.position}
                        onChange={(e) => setFormData({...formData, position: e.target.value})}
                      >
                        <option value="left">{t('Left')}</option>
                        <option value="center">{t('Center')}</option>
                        <option value="right">{t('Right')}</option>
                      </select>
                    </div>
                    <div className="form-row">
                      <label>{t('Category')}</label>
                      <input
                        type="text"
                        value={formData.category}
                        onChange={(e) => setFormData({...formData, category: e.target.value})}
                        placeholder={t('Optional category')}
                      />
                    </div>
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

                <div className="form-section">
                  <div className="form-row">
                    <label>{t('Banner Image')} {!editingBanner && '*'}</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      required={!editingBanner}
                    />
                  </div>

                  {imagePreview && (
                    <div className="image-preview">
                      <img src={imagePreview} alt={t('Banner preview')} />
                    </div>
                  )}
                </div>
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm}>
                  {t('Cancel')}
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? t('Saving...') : (editingBanner ? t('Update Banner') : t('Create Banner'))}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Banners List */}
      <div className="banners-grid">
        {banners.map((banner) => (
          <div key={banner._id} className="banner-card">
            <div className="banner-image">
              {banner.image ? (
                <img src={bannerService.resolveImageUrl(banner.image)} alt={banner.title} />
              ) : (
                <div className="no-image">{t('No Image')}</div>
              )}
              <div className="banner-overlay">
                <span className={`status-badge ${banner.isActive ? 'active' : 'inactive'}`}>
                  {banner.isActive ? t('Active') : t('Inactive')}
                </span>
              </div>
            </div>

            <div className="banner-content">
              <h3>{t(banner.title)}</h3>
              {banner.subtitle && <p className="subtitle">{banner.subtitle}</p>}
              {banner.description && <p className="description">{banner.description}</p>}
              
              <div className="banner-meta">
                <span className="position">{t('Position: {position}', { position: banner.position })}</span>
                {banner.category && <span className="category">{t('Category: {category}', { category: banner.category })}</span>}
              </div>

              <div className="banner-actions">
                <button
                  className="btn-edit"
                  onClick={() => handleEdit(banner)}
                >
                  {t('Edit')}
                </button>
                <button
                  className={`btn-toggle ${banner.isActive ? 'deactivate' : 'activate'}`}
                  onClick={() => handleToggleStatus(banner._id)}
                >
                  {banner.isActive ? t('Deactivate') : t('Activate')}
                </button>
                <button
                  className="btn-delete"
                  onClick={() => setDeleteConfirm(banner._id)}
                >
                  {t('Delete')}
                </button>
              </div>
            </div>
          </div>
        ))}

        {banners.length === 0 && !loading && (
          <div className="empty-state">
            <div className="empty-icon"><ImageIcon size={42} strokeWidth={1.6} aria-hidden="true" /></div>
            <h3>{t('No banners found')}</h3>
            <p>{t('Create your first banner to showcase on the homepage')}</p>
            <button className="btn-primary" onClick={() => setShowForm(true)}>
              {t('Add Your First Banner')}
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>{t('Delete Banner')}</h3>
            <p>{t('Are you sure you want to delete this banner? This action cannot be undone.')}</p>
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