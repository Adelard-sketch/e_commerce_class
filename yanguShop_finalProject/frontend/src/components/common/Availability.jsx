import React from 'react';
import { MapPin } from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';
import { useTranslation } from '../../hooks/useTranslation';

/*
 * Where a product can be delivered, from the cities the admin assigned to it (product.locations).
 * A product with no city yet is shown as "availability to be confirmed", never as available.
 */
export default function Availability({ product, compact = false }) {
  const { t } = useTranslation();
  const { cityInfo } = usePreferences();
  const list = product?.locations || [];
  const cities = list.map((l) => l.name).filter(Boolean);

  let tone = 'ys-badge-neutral';
  let text;
  if (!list.length) {
    text = t('Availability to be confirmed');
  } else if (cityInfo && list.some((l) => l.slug === cityInfo.slug)) {
    tone = 'ys-badge-success';
    text = t('Available in {cities}', { cities: cities.join(', ') });
  } else if (cityInfo) {
    tone = 'ys-badge-warning';
    text = t('Only in {cities}', { cities: cities.join(', ') });
  } else {
    tone = 'ys-badge-info';
    text = t('Available in {cities}', { cities: cities.join(', ') });
  }

  return (
    <span className={`ys-badge ${tone} ys-availability${compact ? ' is-compact' : ''}`}>
      <MapPin size={12} aria-hidden="true" /> {text}
    </span>
  );
}
