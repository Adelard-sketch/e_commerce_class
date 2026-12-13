import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation';
import { resolveImageUrl } from '../../services/product.service';
import Price from './Price';
import './ApartmentCard.css';

export default React.memo(function ApartmentCard({ apartment }) {
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const {
    id,
    images = [],
    title,
    location,
    price,
    currency,
    city,
    neighborhood,
    size,
    description,
    bedrooms,
    bathrooms,
    floor,
    amenities = [],
    available,       // 'now' | 'soon' | 'unavailable'
    availableDate,
  } = apartment;

  const availLabel = available === 'now' ? t('apartments.availableNow')
    : available === 'soon' && availableDate ? `${t('apartments.availableFrom')} ${new Date(availableDate).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`
    : available === 'soon' ? 'Available soon'
    : available === 'unavailable' ? 'Not available'
    : null;
  const cover = resolveImageUrl(images[0]);

  const availClass = available === 'now' ? 'avail-now' : 'avail-soon';

  const handleCardClick = () => {
    navigate(`/apartment/${id}`);
  };

  return (
    <div className="apt-card" onClick={handleCardClick} style={{ cursor: 'pointer' }}>
      {/* Image */}
      <div className="apt-img-wrap">
        {cover ? (
          <img
            src={cover}
            alt={title}
            className="apt-img"
            loading="lazy"
            decoding="async"
            onError={e => { e.currentTarget.style.visibility = 'hidden'; }}
          />
        ) : <div className="apt-img" style={{ background: 'var(--navy-50)' }} aria-hidden="true" />}
        <div className="apt-img-overlay" />

        {/* Availability badge */}
        {availLabel && (
          <span className={`apt-pill apt-avail ${availClass}`}>{availLabel}</span>
        )}

        {/* Photo count */}
        {images.length > 1 && (
          <div className="apt-pill apt-photos">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
            {images.length} {t('apartments.photos')}
          </div>
        )}

        {/* Price + size overlay */}
        <div className="apt-overlay-bottom">
          <div className="apt-price">
            <Price amount={price} currency={currency} className="apt-price-amt" />
            <span className="apt-price-mo">{t('apartments.perMonth')}</span>
          </div>
          {size > 0 && (
            <span className="apt-size-pill">{size} m²</span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="apt-body">
        {/* Title + location */}
        <div>
          <h3 className="apt-title">{title}</h3>
          <div className="apt-location">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="#b42318">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
            </svg>
            {[neighborhood, city?.name].filter(Boolean).join(', ') || location}
          </div>
        </div>

        {/* Specs */}
        <div className="apt-specs">
          <Spec icon={<BedIcon />} label={`${bedrooms} ${bedrooms === 1 ? t('apartments.bed') : t('apartments.beds')}`} />
          <Spec icon={<BathIcon />} label={`${bathrooms} ${bathrooms === 1 ? t('apartments.bath') : t('apartments.baths')}`} />
          {floor != null && <Spec icon={<FloorIcon />} label={`${t('apartments.floor')} ${floor}`} />}
        </div>

        {/* Description */}
        <p className="apt-desc">{description}</p>

        {/* Amenity tags */}
        {amenities.length > 0 && (
          <div className="apt-tags">
            {amenities.slice(0, 3).map((a, i) => (
              <span key={i} className="apt-tag">{t(a)}</span>
            ))}
            {amenities.length > 3 && (
              <span className="apt-tag-more">+{amenities.length - 3} {t('apartments.more')}</span>
            )}
          </div>
        )}

        <div className="apt-divider" />

        {/* Actions */}
        <div className="apt-actions">
          <button
            className="apt-btn-primary"
            onClick={(e) => { e.stopPropagation(); navigate(`/apartment/${id}`); }}
          >
            {t('View and book')}
          </button>
          <button
            className="apt-btn-secondary"
            onClick={(e) => { e.stopPropagation(); navigate(`/apartment/${id}?tour=1`); }}
          >
            {t('Request a tour')}
          </button>
        </div>
      </div>
    </div>
  );
});

// ── Helpers ───────────────────────────────────────────────

function Spec({ icon, label }) {
  return (
    <div className="apt-spec">
      {icon}
      <span>{label}</span>
    </div>
  );
}

function BedIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 22V8l9-6 9 6v14" />
      <path d="M9 22V12h6v10" />
    </svg>
  );
}

function BathIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 12h16M4 12a8 8 0 0 1 16 0" />
      <path d="M4 18h16" />
      <path d="M7 18v2M17 18v2" />
    </svg>
  );
}

function FloorIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </svg>
  );
}

