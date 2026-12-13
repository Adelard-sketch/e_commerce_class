/*
This page lets admins arrange homepage category showcases.
AI contribution: 23%; Personal effort: 77%.
I asked AI to clarify how admins arrange homepage categories.
Order and visibility decide which collections shoppers notice first.
*/

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import categoryShowcaseService from '../services/categoryShowcase.service';
import './AdminCategoryShowcase.css';
import { useTranslation } from '../hooks/useTranslation';
import { Tag } from 'lucide-react';

export default function AdminCategoryShowcase() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    kicker: '',
    description: '',
    category: '',
    span: 1,
    buttonText: 'Explore Collection',
    isActive: true
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  const categoryOptions = [
    'Shoes', 'Electronics', 'Phones', 'Laptops', 'Apartments', 'Drinks',
    'SportFitness', 'Furniture', 'HomeGarden', 'Agriculture', 'Accessories',
    'Bags', 'Men', 'Women', 'Baby'
  ];

  useEffect(() => {
    if (!user || user.role !== 'admin') navigate('/login');
  }, [user, navigate]);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
      const data = await categoryShowcaseService.getCategoryShowcases();
      setCategories(data || []);
    } catch (err) {
      setError(t('Failed to load category showcases'));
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

    if (!formData.category.trim()) {
      setError(t('Category is required'));
      return;
    }

    if (!formData.description.trim()) {
      setError(t('Description is required'));
      return;
    }

    if (!editingCategory && !imageFile) {
      setError(t('Image is required for new category showcases'));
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

      if (editingCategory) {
        await categoryShowcaseService.updateCategoryShowcase(editingCategory._id, fd);
      } else {
        await categoryShowcaseService.createCategoryShowcase(fd);
      }

      await loadCategories();
      resetForm();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || t('Failed to save category showcase'));
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (category) => {
    setEditingCategory(category);
    setFormData({
      title: category.title || '',
      kicker: category.kicker || '',
      description: category.description || '',
      category: category.category || '',
      span: category.span || 1,
      buttonText: category.buttonText || 'Explore Collection',
      isActive: category.isActive !== false
    });
    setImagePreview(category.image ? categoryShowcaseService.resolveImageUrl(category.image) : null);
    setShowForm(true);
  };

  const handleDelete = async (categoryId) => {
    try {
      await categoryShowcaseService.deleteCategoryShowcase(categoryId);
      setCategories(categories.filter(c => c._id !== categoryId));
      setDeleteConfirm(null);
    } catch (err) {
      setError(t('Failed to delete category showcase'));
      console.error(err);
    }
  };

  const handleToggleStatus = async (categoryId) => {
    try {
      const updatedCategory = await categoryShowcaseService.toggleCategoryShowcaseStatus(categoryId);
      setCategories(categories.map(c => c._id === categoryId ? updatedCategory : c));
    } catch (err) {
      setError(t('Failed to toggle category showcase status'));
      console.error(err);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      kicker: '',
      description: '',
      category: '',
      span: 1,
      buttonText: 'Explore Collection',
      isActive: true
    });
    setImageFile(null);
    setImagePreview(null);
    setEditingCategory(null);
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

  if (loading && categories.length === 0) {
    return <div className="admin-loading">{t('Loading category showcases...')}</div>;
  }

  return (
    <div className="admin-category-showcase">
      <div className="admin-header">
        <div>
          <h1>{t('Category Showcase Management')}</h1>
          <p className="subtitle">{t('Manage featured categories displayed on the homepage')}</p>
        </div>
        <button 
          className="btn-primary"
          onClick={() => setShowForm(true)}
        >
          {t('Add New Category')}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Category Form */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal category-form-modal">
            <div className="modal-header">
              <h3>{editingCategory ? t('Edit Category Showcase') : t('Add New Category Showcase')}</h3>
              <button className="modal-close" onClick={resetForm}>×</button>
            </div>

            <form onSubmit={handleSubmit} className="category-form">
              <div className="form-grid">
                <div className="form-section">
                  <div className="form-row">
                    <label>{t('Title *')}</label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                      placeholder={t('e.g., Women\'s Fashion')}
                      required
                    />
                  </div>

                  <div className="form-row">
                    <label>{t('Kicker')}</label>
                    <input
                      type="text"
                      value={formData.kicker}
                      onChange={(e) => setFormData({...formData, kicker: e.target.value})}
                      placeholder={t('e.g., Modern Elegance')}
                    />
                  </div>

                  <div className="form-row">
                    <label>{t('Description *')}</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      placeholder={t('Brief description of the category')}
                      rows={3}
                      required
                    />
                  </div>

                  <div className="form-row-group">
                    <div className="form-row">
                      <label>{t('Category *')}</label>
                      <select
                        value={formData.category}
                        onChange={(e) => setFormData({...formData, category: e.target.value})}
                        required
                      >
                        <option value="">{t('Select category')}</option>
                        {categoryOptions.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-row">
                      <label>{t('Span')}</label>
                      <select
                        value={formData.span}
                        onChange={(e) => setFormData({...formData, span: Number(e.target.value)})}
                      >
                        <option value={1}>{t('1 Column')}</option>
                        <option value={2}>{t('2 Columns')}</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-row">
                    <label>{t('Button Text')}</label>
                    <input
                      type="text"
                      value={formData.buttonText}
                      onChange={(e) => setFormData({...formData, buttonText: e.target.value})}
                      placeholder={t('Explore Collection')}
                    />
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
                    <label>{t('Category Image')} {!editingCategory && '*'}</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      required={!editingCategory}
                    />
                  </div>

                  {imagePreview && (
                    <div className="image-preview">
                      <img src={imagePreview} alt={t('Category preview')} />
                    </div>
                  )}

                  <div className="span-preview">
                    <label>{t('Layout Preview:')}</label>
                    <div className={`preview-grid span-${formData.span}`}>
                      <div className="preview-card">
                        <div className="preview-image">
                          {imagePreview ? (
                            <img src={imagePreview} alt={t('Preview')} />
                          ) : (
                            <div className="placeholder">{t('Image')}</div>
                          )}
                        </div>
                        <div className="preview-content">
                          <p className="preview-kicker">{formData.kicker || t('Kicker')}</p>
                          <h4 className="preview-title">{formData.title || t('Title')}</h4>
                          <p className="preview-desc">{formData.description || t('Description')}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm}>
                  {t('Cancel')}
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? t('Saving...') : (editingCategory ? t('Update Category') : t('Create Category'))}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Categories Grid */}
      <div className="categories-grid">
        {categories.map((category) => (
          <div key={category._id} className={`category-card span-${category.span}`}>
            <div className="category-image">
              {category.image ? (
                <img src={categoryShowcaseService.resolveImageUrl(category.image)} alt={category.title} />
              ) : (
                <div className="no-image">{t('No Image')}</div>
              )}
              <div className="category-overlay">
                <span className={`status-badge ${category.isActive ? 'active' : 'inactive'}`}>
                  {category.isActive ? t('Active') : t('Inactive')}
                </span>
                <span className="span-badge">{t('{span} Col', { span: category.span })}</span>
              </div>
            </div>

            <div className="category-content">
              {category.kicker && <p className="category-kicker">{category.kicker}</p>}
              <h3>{t(category.title)}</h3>
              <p className="category-description">{category.description}</p>
              
              <div className="category-meta">
                <span className="category-name">{t('Category: {category}', { category: category.category })}</span>
                <span className="button-text">{t('Button: "{buttonText}"', { buttonText: category.buttonText })}</span>
              </div>

              <div className="category-actions">
                <button
                  className="btn-edit"
                  onClick={() => handleEdit(category)}
                >
                  {t('Edit')}
                </button>
                <button
                  className={`btn-toggle ${category.isActive ? 'deactivate' : 'activate'}`}
                  onClick={() => handleToggleStatus(category._id)}
                >
                  {category.isActive ? t('Deactivate') : t('Activate')}
                </button>
                <button
                  className="btn-delete"
                  onClick={() => setDeleteConfirm(category._id)}
                >
                  {t('Delete')}
                </button>
              </div>
            </div>
          </div>
        ))}

        {categories.length === 0 && !loading && (
          <div className="empty-state">
            <div className="empty-icon"><Tag size={42} strokeWidth={1.6} aria-hidden="true" /></div>
            <h3>{t('No category showcases found')}</h3>
            <p>{t('Create your first category showcase to feature on the homepage')}</p>
            <button className="btn-primary" onClick={() => setShowForm(true)}>
              {t('Add Your First Category')}
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>{t('Delete Category Showcase')}</h3>
            <p>{t('Are you sure you want to delete this category showcase? This action cannot be undone.')}</p>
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