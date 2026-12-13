/*
This service loads catalog data, resolves product images, and updates admin products.
AI contribution: 76%; Personal effort: 24%.
AI helped me check how product requests use caching and clear it after edits.
I learned to avoid showing stale catalog data after a product change.
*/

import api, { withRequestDedup, clearRequestCache } from './api';
import { API_ORIGIN } from '../config/runtime';

// Uploaded images are served by the Laravel API host (see config/runtime.js).
const BACKEND_URL = API_ORIGIN;

// Memoization cache for image URL resolution (avoid re-computing same URLs)
const imageUrlCache = new Map();

// Helper function to resolve image URLs (memoized to avoid recomputation)
export const resolveImageUrl = (imageUrl) => {
  // Return null for falsy values
  if (!imageUrl) return null;
  if (typeof imageUrl === 'string' && /^\/storage\/?$/.test(imageUrl.trim())) return null;
  
  // Check cache first
  if (imageUrlCache.has(imageUrl)) {
    return imageUrlCache.get(imageUrl);
  }
  
  let resolvedUrl = null;
  
  // If it's a data URI or blob URL, return as-is (don't treat as relative path)
  if (typeof imageUrl === 'string' && (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:'))) {
    resolvedUrl = imageUrl;
  }
  // If it's a non-string (like an imported image module), convert to string directly
  else if (typeof imageUrl !== 'string') {
    // Imported images from webpack are string paths
    resolvedUrl = String(imageUrl);
  }
  // If it's already a full URL, return as is
  else if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    resolvedUrl = imageUrl;
  }
  // If it looks like a bundled webpack asset (contains /static/), return as is
  else if (imageUrl.includes('/static/')) {
    resolvedUrl = imageUrl;
  }
  // If it's a public asset path like /assets/, try to resolve from webpack first
  // This handles both backend and frontend asset references
  else if (imageUrl.startsWith('/assets/')) {
    // Try to return as-is first - the browser might serve from public folder
    resolvedUrl = imageUrl;
  }
  // If it's a relative path starting with /, prepend backend URL
  else if (imageUrl.startsWith('/')) {
    const storagePrefix = '/storage/';
    resolvedUrl = imageUrl.startsWith(storagePrefix)
      ? `${BACKEND_URL}/uploaded-storage/${imageUrl.slice(storagePrefix.length)}`
      : `${BACKEND_URL}${imageUrl}`;
  }
  // Otherwise assume it's a relative path
  else {
    resolvedUrl = `${BACKEND_URL}/${imageUrl}`;
  }
  
  // Cache the result
  imageUrlCache.set(imageUrl, resolvedUrl);
  return resolvedUrl;
};

// Storefront reads are de-duplicated: identical calls from different components share one request.
export const listProducts = (params = {}) => withRequestDedup(
  `products:${JSON.stringify(params)}`,
  () => api.get('/products', { params }).then(r => r.data),
);
export const getFeaturedProducts = (limit = 20) => withRequestDedup(
  `products:featured:${limit}`,
  () => api.get('/products/featured', { params: { limit } }).then(r => {
    const data = r.data;
    return Array.isArray(data) ? data : (data?.data || []);
  }),
);
export const getCategories = () => withRequestDedup(
  'products:categories',
  () => api.get('/products/categories').then(r => r.data?.data || []),
  5 * 60 * 1000,
);
export const getProduct = (id) => api.get(`/products/${id}`).then(r => r.data && r.data.product ? r.data.product : r.data);

/* ---- Admin ---- */
export const adminListProducts = (params = {}) => api.get('/admin/products', { params }).then(r => r.data);
export const createProduct = (data) => api.post('/products', data).then((r) => { clearRequestCache('products'); return r.data; });
export const updateProduct = (id, data) => {
  const request = (typeof FormData !== 'undefined' && data instanceof FormData)
    ? (data.has('_method') || data.append('_method', 'PUT'), api.post(`/products/${id}`, data))
    : api.put(`/products/${id}`, data);
  return request.then((r) => { clearRequestCache('products'); return r.data; });
};
export const toggleProduct = (id) => api.patch(`/products/${id}/toggle`).then((r) => { clearRequestCache('products'); return r.data; });
export const deleteProduct = (id) => api.delete(`/products/${id}`).then((r) => { clearRequestCache('products'); return r.data; });

export default {
  listProducts, getFeaturedProducts, getCategories, getProduct, resolveImageUrl,
  adminListProducts, createProduct, updateProduct, toggleProduct, deleteProduct,
};
