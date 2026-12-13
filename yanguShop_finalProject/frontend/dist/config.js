/*
 * YanguShop runtime settings (public, safe to publish).
 *
 * This file is read by the browser when the shop loads, so these values can be changed on the
 * server without rebuilding the React app. NEVER put passwords, API secrets or private keys here:
 * everything in this file is visible to every visitor.
 *
 * apiUrl  The Laravel API, ending in /api. A path on the same server (recommended) or a full URL.
 * contact Shown in the footer and header. Leave a value empty to hide it.
 * social  Official social media pages (full https:// links). Empty values are hidden.
 */
window.YANGUSHOP_CONFIG = {
  apiUrl: '/~borauzima.adelard/ecommerce-class/yanguShop-api/api',

  contact: {
    email: 'support@yangushop.com',
    phone: '',
    address: 'Lubumbashi · Goma, RD Congo',
  },

  social: {
    facebook: '',
    instagram: '',
    twitter: '',
    linkedin: '',
    youtube: '',
    whatsapp: '',
  },
};
