import React, { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import apartmentService from '../../services/apartment.service';
import { errorMessage } from '../../context/ToastContext';
import './ContactApartmentModal.css';

const ContactApartmentModal = ({ isOpen, apartment, user, onClose, onSuccess, type = 'contact' }) => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    message: '',
    date: new Date().toISOString().split('T')[0] // For tour scheduling
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !apartment) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    setError(null);
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      setError(t('checkout.firstName') + ' ' + t('common.required'));
      return false;
    }
    if (!formData.email.trim()) {
      setError(t('auth.email') + ' ' + t('common.required'));
      return false;
    }
    if (!formData.email.includes('@')) {
      setError(t('auth.invalidEmail'));
      return false;
    }
    if (!formData.phone.trim()) {
      setError(t('checkout.phone') + ' ' + t('common.required'));
      return false;
    }
    if (type === 'tour' && !formData.date) {
      setError(t('Date is required'));
      return false;
    }
    if (type === 'contact' && !formData.message.trim()) {
      setError(t('Message is required'));
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);
    try {
      let response;
      
      if (type === 'tour') {
        response = await apartmentService.scheduleTour(apartment._id || apartment.id, {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          date: formData.date
        });
      } else {
        response = await apartmentService.contactLandlord(apartment._id || apartment.id, {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          message: formData.message
        });
      }

      if (response.success) {
        onSuccess && onSuccess();
        onClose();
        setFormData({
          name: user?.name || '',
          email: user?.email || '',
          phone: user?.phone || '',
          message: '',
          date: new Date().toISOString().split('T')[0]
        });
      } else {
        setError(response.message || t('Failed to send request'));
      }
    } catch (err) {
      setError(errorMessage(err, t('An error occurred. Please try again.')));
    } finally {
      setLoading(false);
    }
  };

  const title = type === 'tour' ? t('apartments.scheduleTour') : t('apartments.contactLandlord');
  const subtitle = apartment.title || 'Apartment';

  return (
    <div className="contact-modal-overlay" onClick={onClose}>
      <div className="contact-modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="contact-modal-header">
          <div>
            <h2 className="contact-modal-title">{title}</h2>
            <p className="contact-modal-subtitle">{subtitle}</p>
          </div>
          <button className="contact-modal-close" onClick={onClose} aria-label={t('Close')}>
            ✕
          </button>
        </div>

        {/* Form */}
        <form className="contact-form" onSubmit={handleSubmit}>
          {error && (
            <div className="contact-form-error">
              {error}
            </div>
          )}

          {/* Name */}
          <div className="contact-form-group">
            <label htmlFor="name" className="contact-form-label">
              {t('checkout.firstName')} <span className="required">*</span>
            </label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder={t('checkout.firstName')}
              className="contact-form-input"
              disabled={loading}
            />
          </div>

          {/* Email */}
          <div className="contact-form-group">
            <label htmlFor="email" className="contact-form-label">
              {t('auth.email')} <span className="required">*</span>
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder={t('auth.email')}
              className="contact-form-input"
              disabled={loading}
            />
          </div>

          {/* Phone */}
          <div className="contact-form-group">
            <label htmlFor="phone" className="contact-form-label">
              {t('checkout.phone')} <span className="required">*</span>
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+1 (555) 123-4567"
              className="contact-form-input"
              disabled={loading}
            />
          </div>

          {/* Date (for tour) */}
          {type === 'tour' && (
            <div className="contact-form-group">
              <label htmlFor="date" className="contact-form-label">
                {t('Preferred Date')} <span className="required">*</span>
              </label>
              <input
                type="date"
                id="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className="contact-form-input"
                disabled={loading}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
          )}

          {/* Message (for contact) */}
          {type === 'contact' && (
            <div className="contact-form-group">
              <label htmlFor="message" className="contact-form-label">
                {t('Message')} <span className="required">*</span>
              </label>
              <textarea
                id="message"
                name="message"
                value={formData.message}
                onChange={handleChange}
                placeholder={t('Tell the landlord about your inquiry...')}
                className="contact-form-textarea"
                rows="4"
                disabled={loading}
              />
            </div>
          )}

          {/* Buttons */}
          <div className="contact-form-actions">
            <button
              type="button"
              className="contact-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              {t('buttons.cancel')}
            </button>
            <button
              type="submit"
              className="contact-btn-submit"
              disabled={loading}
            >
              {loading ? t('Sending...') : t('buttons.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ContactApartmentModal;
