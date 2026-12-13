/*
 * One place for environment-specific settings. Values come from public/config.js
 * (window.YANGUSHOP_CONFIG), which the server can edit without a rebuild.
 * Nothing secret belongs here: everything is visible in the browser.
 */
const raw = (typeof window !== 'undefined' && window.YANGUSHOP_CONFIG) || {};

const isLocalDevHost = typeof window !== 'undefined'
  && ['localhost', '127.0.0.1'].includes(window.location.hostname)
  && process.env.NODE_ENV === 'development';

function cleanUrl(url) {
  return typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
}

/** Laravel API base URL (ends in /api). In local development the CRA proxy forwards /api. */
export const API_URL = isLocalDevHost && !raw.forceApiUrl ? '/api' : (cleanUrl(raw.apiUrl) || '/api');

/** Origin + path of the API host, used to turn "/storage/..." paths into image URLs. */
export const API_ORIGIN = (() => {
  if (/^https?:\/\//i.test(API_URL)) return API_URL.replace(/\/api$/, '');
  if (isLocalDevHost && !raw.forceApiUrl) return 'http://localhost:4000';
  if (typeof window === 'undefined') return '';
  return window.location.origin + API_URL.replace(/\/api$/, '');
})();

export const CONTACT = {
  email: raw.contact?.email || '',
  phone: raw.contact?.phone || '',
  address: raw.contact?.address || '',
};

export const SOCIAL = raw.social || {};

export default { API_URL, API_ORIGIN, CONTACT, SOCIAL };
