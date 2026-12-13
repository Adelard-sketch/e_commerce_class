/*
This service retrieves and updates promotional deals shown in the storefront.
AI contribution: 56%; Personal effort: 44%.
AI helped me check the deal listing and status-toggle requests.
I learned to keep discount content separate from promo-code rules.
*/

import api from './api';

export const getDeals = (params = {}) => api.get('/deals', { params }).then(r => r.data.data);
export const getDeal = (id) => api.get(`/deals/${id}`).then(r => r.data.data);
export const createDeal = (data) => api.post('/deals', data).then(r => r.data.data);
export const updateDeal = (id, data) => api.put(`/deals/${id}`, data).then(r => r.data.data);
export const deleteDeal = (id) => api.delete(`/deals/${id}`).then(r => r.data);
export const toggleDealStatus = (id) => api.patch(`/deals/${id}/toggle`).then(r => r.data.data);

export default { 
  getDeals, 
  getDeal, 
  createDeal, 
  updateDeal, 
  deleteDeal, 
  toggleDealStatus 
};