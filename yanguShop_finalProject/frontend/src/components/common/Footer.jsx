import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Linkedin, Mail, MapPin, MessageCircle, Phone, Twitter, Youtube } from 'lucide-react';
import { SITE, SOCIAL_LINKS } from '../../config/site';
import { PRODUCT_CATEGORIES } from '../../constants/catalog';
import logo from '../../assets/logo.svg';
import './Footer.css';
import { useTranslation } from '../../hooks/useTranslation';

const SOCIAL_ICONS = { facebook: Facebook, instagram: Instagram, twitter: Twitter, linkedin: Linkedin, youtube: Youtube, whatsapp: MessageCircle };
const FEATURED_CATEGORIES = PRODUCT_CATEGORIES.filter((c) => ['Phones', 'Laptops', 'Shoes', 'Electronics', 'Furniture'].includes(c.value));

export default function Footer() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer" id="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <Link to="/" className="site-footer-logo" aria-label={t('YanguShop home')}>
            <img src={logo} alt="" width="40" height="40" loading="lazy" />
            <span>{SITE.name}</span>
          </Link>
          <p>{t(SITE.tagline)}</p>
          {SOCIAL_LINKS.length > 0 && (
            <ul className="site-footer-social" aria-label={t('Follow us')}>
              {SOCIAL_LINKS.map(({ key, label, url }) => {
                const Icon = SOCIAL_ICONS[key];
                return (
                  <li key={key}>
                    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
                      <Icon size={18} aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <nav aria-label={t('Quick links')}>
          <h2>{t('Quick links')}</h2>
          <ul>
            <li><Link to="/">{t('Home')}</Link></li>
            <li><Link to="/shop">{t('Shop')}</Link></li>
            <li><Link to="/cart">{t('Cart')}</Link></li>
            <li><Link to="/dashboard">{t('My account')}</Link></li>
            <li><Link to="/orders">{t('Track my orders')}</Link></li>
          </ul>
        </nav>

        <nav aria-label={t('Product categories')}>
          <h2>{t('Products')}</h2>
          <ul>
            {FEATURED_CATEGORIES.map((c) => (
              <li key={c.value}><Link to={`/search?category=${encodeURIComponent(c.value)}`}>{t(c.label)}</Link></li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t('Apartments')}>
          <h2>{t('Apartments')}</h2>
          <ul>
            <li><Link to="/apartments">{t('Browse apartments')}</Link></li>
            <li><Link to="/apartments">{t('Book a viewing')}</Link></li>
            <li><Link to="/agent/apply">{t('Become an agent')}</Link></li>
          </ul>
        </nav>

        <div>
          <h2>{t('Contact')}</h2>
          <ul className="site-footer-contact">
            <li><Mail size={16} aria-hidden="true" /><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
            {SITE.phone && <li><Phone size={16} aria-hidden="true" /><a href={`tel:${SITE.phone.replace(/\s/g, '')}`}>{SITE.phone}</a></li>}
            <li><MapPin size={16} aria-hidden="true" /><span>{SITE.address}</span></li>
          </ul>
        </div>
      </div>

      <div className="site-footer-bottom">
        <div className="site-footer-bottom-inner">
          <p>{t('© {year} {name}. All rights reserved. Prices in CDF or USD as shown on each product.', { year: year, name: SITE.name })}</p>
          <p>{t('Designed by')} <strong>{SITE.designer}</strong></p>
        </div>
      </div>
    </footer>
  );
}
