/*
This service caches locations and currency data and manages public locale settings.
AI contribution: 77%; Personal effort: 23%.
AI helped me review when cached rates and city lists need refreshing.
I learned to clear only the affected cache after an admin update.
*/

import api, { withRequestDedup } from './api';

// Cache location and exchange-rate requests for 10 minutes per session.
const TTL = 10 * 60 * 1000;

function cached(key, fetcher) {
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.data);
  } catch { /* ignore */ }
  return withRequestDedup(key, fetcher, TTL).then((data) => {
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch { /* ignore */ }
    return data;
  });
}

export const getLocations = () => cached('ys.locations', () => api.get('/locations').then((r) => r.data.locations || []));
export const getExchangeRate = ({ fresh = false } = {}) => {
  if (fresh) {
    try { sessionStorage.removeItem('ys.rate'); } catch { /* ignore */ }
  }
  return cached('ys.rate', () => api.get('/currency').then((r) => r.data));
};
export const getPublicConfig = () => cached('ys.publicConfig.v2', () => api.get('/config/public').then((r) => r.data));

export const adminLocations = () => api.get('/admin/locations').then((r) => r.data.locations || []);
export const createLocation = (data) => api.post('/admin/locations', data).then((r) => { sessionStorage.removeItem('ys.locations'); return r.data.location; });
export const updateLocation = (id, data) => api.put(`/admin/locations/${id}`, data).then((r) => { sessionStorage.removeItem('ys.locations'); return r.data.location; });
export const rateHistory = () => api.get('/admin/exchange-rates').then((r) => r.data);
export const setExchangeRate = (data) => api.post('/admin/exchange-rates', data).then((r) => { sessionStorage.removeItem('ys.rate'); return r.data; });
export const refreshExchangeRate = () => api.post('/admin/exchange-rates/refresh').then((r) => { sessionStorage.removeItem('ys.rate'); return r.data; });
export const priceConversions = (params = {}) => api.get('/admin/price-conversions', { params }).then((r) => r.data);
export const reviewConversions = (ids) => api.post('/admin/price-conversions/review', { ids }).then((r) => r.data);
