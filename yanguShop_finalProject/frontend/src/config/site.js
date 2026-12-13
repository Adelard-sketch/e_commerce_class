import { CONTACT, SOCIAL } from './runtime';

/* Public site details used by the footer and contact links. Contact details and social pages
 * are configured in public/config.js, so only real, configured accounts are shown. */
export const SITE = {
  name: 'YanguShop',
  tagline: 'Quality products and trusted apartment rentals in Lubumbashi and Goma, with clear prices in Congolese francs and US dollars.',
  email: CONTACT.email || 'support@yangushop.com',
  phone: CONTACT.phone || '',
  address: CONTACT.address || 'Lubumbashi · Goma, RD Congo',
  designer: 'Adeloh',
};

export const SOCIAL_LINKS = [
  { key: 'facebook', label: 'Facebook', url: SOCIAL.facebook },
  { key: 'instagram', label: 'Instagram', url: SOCIAL.instagram },
  { key: 'twitter', label: 'X (Twitter)', url: SOCIAL.twitter },
  { key: 'linkedin', label: 'LinkedIn', url: SOCIAL.linkedin },
  { key: 'youtube', label: 'YouTube', url: SOCIAL.youtube },
  { key: 'whatsapp', label: 'WhatsApp', url: SOCIAL.whatsapp },
].filter((link) => typeof link.url === 'string' && /^https:\/\//.test(link.url));
