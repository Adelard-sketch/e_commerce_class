/*
This service manages storefront banners and turns uploaded image paths into usable URLs.
AI contribution: 58%; Personal effort: 42%.
AI helped me review the banner endpoints and the different image path formats.
I learned to handle full URLs and local asset paths separately.
*/

import api from './api';
import { API_ORIGIN } from '../config/runtime';

// Uploaded images are served by the Laravel API host (see config/runtime.js).
const BACKEND_URL = API_ORIGIN;

// Helper function to resolve image URLs
export const resolveImageUrl = (imageUrl) => {
  if (!imageUrl) return null;
  if (typeof imageUrl === 'string' && /^\/storage\/?$/.test(imageUrl.trim())) return null;
  if (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) return imageUrl;
  if (typeof imageUrl !== 'string') return String(imageUrl);
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
  if (imageUrl.includes('/static/')) return imageUrl;
  if (imageUrl.startsWith('/assets/')) return imageUrl;
  if (imageUrl.startsWith('/')) {
    const storagePrefix = '/storage/';
    return imageUrl.startsWith(storagePrefix)
      ? `${BACKEND_URL}/uploaded-storage/${imageUrl.slice(storagePrefix.length)}`
      : `${BACKEND_URL}${imageUrl}`;
  }
  return `${BACKEND_URL}/${imageUrl}`;
};

export const getBanners = (params = {}) => api.get('/banners', { params }).then(r => r.data.data);
export const getBanner = (id) => api.get(`/banners/${id}`).then(r => r.data.data);
export const createBanner = (data) => {
  return api.post('/banners', data).then(r => r.data.data);
};
export const updateBanner = (id, data) => {
  return api.put(`/banners/${id}`, data).then(r => r.data.data);
};
export const deleteBanner = (id) => api.delete(`/banners/${id}`).then(r => r.data);
export const toggleBannerStatus = (id) => api.patch(`/banners/${id}/toggle`).then(r => r.data.data);

export default { 
  getBanners, 
  getBanner, 
  createBanner, 
  updateBanner, 
  deleteBanner, 
  toggleBannerStatus, 
  resolveImageUrl 
};