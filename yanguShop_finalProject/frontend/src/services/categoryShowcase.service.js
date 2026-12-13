/*
This service manages homepage category showcases and resolves their image URLs.
AI contribution: 54%; Personal effort: 46%.
AI helped me compare category showcase requests with the banner service pattern.
I learned to keep similar content services consistent without mixing their endpoints.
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

export const getCategoryShowcases = (params = {}) => api.get('/category-showcases', { params }).then(r => r.data.data);
export const getCategoryShowcase = (id) => api.get(`/category-showcases/${id}`).then(r => r.data.data);
export const createCategoryShowcase = (data) => {
  return api.post('/category-showcases', data).then(r => r.data.data);
};
export const updateCategoryShowcase = (id, data) => {
  return api.put(`/category-showcases/${id}`, data).then(r => r.data.data);
};
export const deleteCategoryShowcase = (id) => api.delete(`/category-showcases/${id}`).then(r => r.data);
export const toggleCategoryShowcaseStatus = (id) => api.patch(`/category-showcases/${id}/toggle`).then(r => r.data.data);

export default { 
  getCategoryShowcases, 
  getCategoryShowcase, 
  createCategoryShowcase, 
  updateCategoryShowcase, 
  deleteCategoryShowcase, 
  toggleCategoryShowcaseStatus, 
  resolveImageUrl 
};