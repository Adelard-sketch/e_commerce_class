/*
This page shows rental details and inquiry options.
AI contribution: 67%; Personal effort: 33%.
AI suggestions helped me align rental details with inquiry actions.
Booking options should match the listing that a renter is viewing.
*/

import React, { useState, useEffect, useContext } from 'react';
import { useLocation, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, MapPin } from 'lucide-react';
import apartmentService from '../services/apartment.service';
import { resolveImageUrl } from '../services/product.service';
import Price from '../components/common/Price';
import { AuthContext } from '../context/AuthContext';
import { errorMessage, useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui';
import './ApartmentDetail.css';
import { useTranslation } from '../hooks/useTranslation';

const EMPTY_REQUEST = { tourRequired: false, preferredDate: '', preferredTime: '', message: '' };

const ApartmentDetail = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useContext(AuthContext);
  const [apartment, setApartment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestForm, setRequestForm] = useState(EMPTY_REQUEST);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const { notify } = useToast();

  useEffect(() => { fetchApartment(); }, [id]);

  useEffect(() => {
    if (searchParams.get('tour') === '1') {
      if (!user) {
        navigate('/login', { state: { from: location }, replace: true });
        return;
      }
      setRequestForm({ ...EMPTY_REQUEST, tourRequired: true });
      setRequestOpen(true);
    }
  }, [location, navigate, searchParams, user]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setRequestOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openRequest = (tourRequired = false) => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setRequestForm({ ...EMPTY_REQUEST, tourRequired });
    setRequestOpen(true);
  };

  const fetchApartment = async () => {
    try {
      setLoading(true);
      const response = await apartmentService.getApartment(id);
      setApartment(response.data || null);
    } catch (err) {
      setApartment(null);
      setLoadError(err?.response?.status === 404 ? '' : errorMessage(err, t('Could not load this apartment.')));
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apartmentService.createRentalRequest(id, {
        tourRequired: requestForm.tourRequired,
        preferredDate: requestForm.tourRequired ? requestForm.preferredDate : null,
        preferredTime: requestForm.tourRequired ? requestForm.preferredTime : null,
        message: requestForm.message,
      });
      setRequestOpen(false);
      setRequestForm(EMPTY_REQUEST);
      notify(t('Rental request sent. Follow its status in your account.'), 'success');
      navigate('/dashboard');
    } catch (err) {
      notify(errorMessage(err, t('Could not send your rental request. Please try again.')), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const images = (apartment?.images || []).map(resolveImageUrl).filter(Boolean);
  const nextImage = () => setCurrentImageIndex(p => p === images.length - 1 ? 0 : p + 1);
  const prevImage = () => setCurrentImageIndex(p => p === 0 ? images.length - 1 : p - 1);

  if (loading) {
    return (
      <PageLoader label={t('Loading apartment details…')} />
    );
  }

  if (!apartment) {
    return (
      <div className="apartment-not-found">
        <h2>{loadError ? t('Something went wrong') : t('Apartment not found')}</h2>
        <p>{loadError || t('This listing is no longer available. It may have been rented or removed.')}</p>
        <button onClick={() => navigate('/apartments')} className="back-btn">{t('Back to Apartments')}</button>
      </div>
    );
  }

  const availLabel = apartment.available === 'now' ? 'Available now'
    : apartment.available === 'soon' && apartment.availableDate
      ? `Available ${new Date(apartment.availableDate).toLocaleDateString()}`
      : apartment.available === 'soon' ? 'Available soon'
      : 'Availability TBD';

  return (
    <div className="apartment-detail">

      <div className="apartment-header">
        <button onClick={() => navigate('/apartments')} className="back-button">{t('← Back to Apartments')}</button>
      </div>

      <div className="apartment-gallery">
        <div className="main-image">
          {images.length > 0
            ? <img src={images[currentImageIndex]} alt={apartment.title} className="gallery-image" />
            : <div className="gallery-image" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gray-400)' }}><Building2 size={56} /></div>}
          {images.length > 1 && (
            <>
              <button className="gallery-nav prev" onClick={prevImage} aria-label={t('Previous photo')}>‹</button>
              <button className="gallery-nav next" onClick={nextImage} aria-label={t('Next photo')}>›</button>
            </>
          )}
        </div>
        {images.length > 1 && (
          <div className="image-thumbnails">
            {images.map((image, index) => (
              <img key={index} src={image} alt={`${apartment.title} ${index + 1}`}
                className={`thumbnail ${index === currentImageIndex ? 'active' : ''}`}
                onClick={() => setCurrentImageIndex(index)} />
            ))}
          </div>
        )}
      </div>

      <div className="apartment-content">
        <div className="apartment-main">
          <div className="apartment-info">
            <h1 className="apartment-title">{t(apartment.title)}</h1>
            <div className="apartment-location">
              <MapPin size={16} aria-hidden="true" />
              {[apartment.location, apartment.neighborhood, apartment.city?.name].filter(Boolean).join(' · ')}
            </div>
            <div className="apartment-price">
              <Price amount={apartment.price} currency={apartment.currency} className="price-amount" />
              <span className="price-period">{t('/ month')}</span>
            </div>
            <p className="ys-cell-sub">{t('Minimum payment: {months} months', { months: apartment.minimumRentalMonths || 1 })}</p>
            <div className="availability-badge">{availLabel}</div>
          </div>

          <div className="apartment-specs">
            <div className="spec-item">
              <span className="spec-value">{apartment.bedrooms}</span>
              <span className="spec-label">{apartment.bedrooms === 1 ? t('Bedroom') : t('Bedrooms')}</span>
            </div>
            <div className="spec-item">
              <span className="spec-value">{apartment.bathrooms}</span>
              <span className="spec-label">{apartment.bathrooms === 1 ? t('Bathroom') : t('Bathrooms')}</span>
            </div>
            {apartment.size > 0 && (
              <div className="spec-item">
                <span className="spec-value">{apartment.size}</span>
                <span className="spec-label">m²</span>
              </div>
            )}
            {apartment.floor != null && (
              <div className="spec-item">
                <span className="spec-value">{apartment.floor}</span>
                <span className="spec-label">{t('Floor')}</span>
              </div>
            )}
          </div>

          <div className="apartment-description">
            <h3>{t('Description')}</h3>
            <p>{apartment.description}</p>
          </div>

          {apartment.amenities?.length > 0 && (
            <div className="apartment-amenities">
              <h3>{t('Facilities')}</h3>
              <div className="amenities-grid">
                {apartment.amenities.map((amenity, index) => (
                  <div key={index} className="amenity-item">
                    <span className="amenity-check">✓</span>
                    {t(amenity)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="apartment-sidebar">
          <div className="contact-card">
            <h3>{t('Rent through YanguShop')}</h3>
            <p>{t('Request the apartment here. Our team will assign an agent and coordinate any viewing with you.')}</p>
            <p>{t('After confirmation, choose to pay the minimum term or more, up to 24 months.')}</p>
            <div className="contact-actions">
              <button className="contact-btn primary" onClick={() => openRequest(false)} disabled={apartment.available === 'unavailable'}>
                {t('Request to rent')}
              </button>
              <button className="contact-btn secondary" onClick={() => openRequest(true)} disabled={apartment.available === 'unavailable'}>
                {t('Request a tour')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {requestOpen && (
        <div className="apt-modal-overlay" onClick={() => setRequestOpen(false)}>
          <div className="apt-modal" onClick={e => e.stopPropagation()}>
            <button className="apt-modal-close" onClick={() => setRequestOpen(false)} aria-label={t('Close')}>✕</button>
            <h2>{t('Request this apartment')}</h2>
            <p className="apt-modal-sub">{t(apartment.title)} — {apartment.location}</p>
            <form onSubmit={handleRequestSubmit} className="apt-form">
              <label className="apt-tour-toggle">
                <input
                  type="checkbox"
                  checked={requestForm.tourRequired}
                  onChange={(e) => setRequestForm((form) => ({ ...form, tourRequired: e.target.checked }))}
                />
                {t('I want an agent-led tour before renting')}
              </label>
              {requestForm.tourRequired && (
                <div className="apt-form-row">
                  <label>{t('Preferred date *')}
                    <input
                      required
                      type="date"
                      value={requestForm.preferredDate}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setRequestForm((form) => ({ ...form, preferredDate: e.target.value }))}
                    />
                  </label>
                  <label>{t('Preferred time')}
                    <input
                      type="time"
                      value={requestForm.preferredTime}
                      onChange={(e) => setRequestForm((form) => ({ ...form, preferredTime: e.target.value }))}
                    />
                  </label>
                </div>
              )}
              <label>{t('Message (optional)')}
                <textarea
                  rows={3}
                  value={requestForm.message}
                  onChange={(e) => setRequestForm((form) => ({ ...form, message: e.target.value }))}
                  placeholder={t('Any questions or details')}
                />
              </label>
              <p>{t('Our team will assign an agent. If the rental is confirmed, you can choose how many months of rent to pay online. The landlord receives 95% and YanguShop retains a 5% commission.')}</p>
              <button type="submit" className="apt-form-submit" disabled={submitting}>
                {submitting ? t('Sending…') : t('Send rental request')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApartmentDetail;
