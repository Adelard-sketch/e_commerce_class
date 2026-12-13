/*
This service loads and updates admin agents, orders, payments, and promo codes.
AI contribution: 84%; Personal effort: 16%.
AI helped me check how admin changes and dashboard data move through these endpoints.
I learned to keep each admin action tied to the correct record and status.
*/

import api from './api';

// Agent Management
export const getAgents = (params = {}) => api.get('/agents', {
  params: { ...params, limit: Math.min(Number(params.limit) || 100, 100) },
});
export const getAgentById = (id) => api.get(`/agents/${id}`);
export const createAgent = (data) => api.post('/agents', data);
export const createAdminAgentApplication = (data) => api.post('/admin/agents', data);
export const getDashboardData = () => api.get('/admin/dashboard').then((response) => response.data);
// payload may be { reason }, { promoId }, or { promo: { code, discount, ... } }
export const approveAgent = (id, payload = {}) => api.post(`/agents/${id}/approve`, payload);
export const rejectAgent = (id, reason) => api.post(`/agents/${id}/reject`, { reason });
export const updateAgent = (id, data) => api.put(`/agents/${id}`, data);
export const deactivateAgent = (id) => api.post(`/agents/${id}/deactivate`);
export const deleteAgent = (id) => api.delete(`/agents/${id}`);

// Order Management
export const getAllOrders = (params = {}) => api.get('/orders', { params });
export const getOrderStats = () => api.get('/orders/stats');
export const updateOrderStatus = (id, status) => api.patch(`/orders/${id}/status`, { status });
export const getOrderById = (id) => api.get(`/orders/${id}`);

// Payment Management
export const getAllPayments = (params = {}) => api.get('/payments', {
  params: { ...params, limit: Math.min(Number(params.limit) || 50, 100) },
});
export const getPaymentStats = (params = {}) => api.get('/payments/stats/overview', { params });
export const updatePaymentStatus = (id, status) => api.put(`/payments/${id}/status`, { status });

// Promo Management
// POST to /api/admin/promos (admin router) — frontend `api` base is /api
export const createPromo = (data) => api.post('/admin/promos', data);
export const getPromos = (params = {}) => api.get('/admin/promos', { params });
export const updatePromo = (id, data) => api.put(`/admin/promos/${id}`, data);
export const deletePromo = (id) => api.delete(`/admin/promos/${id}`);


/**
 * Fetch every row of a paginated admin endpoint, 100 at a time.
 * `key` is the array field in the response (e.g. 'orders', 'payments', 'data').
 * Stops after `maxPages` pages to protect the browser on very large datasets.
 */
export async function fetchAllPages(path, key, params = {}, maxPages = 50) {
  const rows = [];
  for (let page = 1; page <= maxPages; page += 1) {
    // eslint-disable-next-line no-await-in-loop
    const { data } = await api.get(path, { params: { ...params, limit: 100, page } });
    const chunk = Array.isArray(data?.[key]) ? data[key] : [];
    rows.push(...chunk);
    const pages = Number(data?.pages ?? data?.pagination?.pages ?? 1);
    if (!chunk.length || page >= pages) break;
  }
  return rows;
}

export default {
  getAgents, getAgentById, createAgent, getDashboardData, approveAgent, rejectAgent, updateAgent, deactivateAgent, deleteAgent,
  getAllOrders, getOrderStats, updateOrderStatus, getOrderById,
  getAllPayments, getPaymentStats, updatePaymentStatus,
  createPromo, getPromos, updatePromo, deletePromo
};
