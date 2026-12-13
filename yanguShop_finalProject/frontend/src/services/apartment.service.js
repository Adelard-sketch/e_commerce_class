/*
This service searches rentals and manages tours, inquiries, booking requests, and payouts.
AI contribution: 78%; Personal effort: 22%.
AI helped me review how listing updates clear stale search results.
I learned to keep renter, agent, and admin actions on the right endpoints.
*/

import api, { withRequestDedup, clearRequestCache } from './api';

/* All apartment calls go through the shared axios client, so the auth token, base URL
 * and error handling are the same as everywhere else. Responses use the
 * { success, message, data } envelope returned by the Laravel API. */
const unwrap = (response) => response.data;

class ApartmentService {
  // Public listing (active apartments only). Returns { success, data: { apartments, pagination } }.
  getApartments(filters = {}) {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v != null));
    return withRequestDedup(`apartments:${JSON.stringify(params)}`, () => api.get('/apartments', { params }).then(unwrap), 15000);
  }

  getApartment(id) {
    return api.get(`/apartments/${id}`).then(unwrap);
  }

  searchApartments(query, filters = {}) {
    return this.getApartments({ ...filters, q: query });
  }

  scheduleTour(id, formData) {
    return api.post(`/apartments/${id}/tour`, formData).then(unwrap);
  }

  contactLandlord(id, formData) {
    return api.post(`/apartments/${id}/message`, formData).then(unwrap);
  }

  recordContact(id) {
    return api.post(`/apartments/${id}/contact`).then(unwrap);
  }

  /* ---- Admin ---- */
  adminList(filters = {}) {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v != null && v !== 'all'));
    return api.get('/admin/apartments', { params }).then(unwrap);
  }

  getApartmentStats() {
    return api.get('/apartments/admin/stats').then(unwrap);
  }

  createApartment(data) {
    return api.post('/apartments', data).then((r) => { clearRequestCache('apartments'); return r.data; });
  }

  updateApartment(id, data) {
    return api.put(`/apartments/${id}`, data).then((r) => { clearRequestCache('apartments'); return r.data; });
  }

  setStatus(id, status) {
    return api.patch(`/apartments/${id}/status`, { status }).then((r) => { clearRequestCache('apartments'); return r.data; });
  }

  bulk(ids, action, status) {
    return api.post('/apartments/bulk', { ids, action, status }).then((r) => { clearRequestCache('apartments'); return r.data; });
  }

  deleteApartment(id) {
    return api.delete(`/apartments/${id}`).then((r) => { clearRequestCache('apartments'); return r.data; });
  }

  uploadApartmentImages(files) {
    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append('images[]', file, file.name);
      formData.append('apartmentImages[]', file, file.name);
    });
    return api.post('/apartments/upload/images', formData).then(unwrap);
  }

  getInquiries(params = {}) {
    return api.get('/admin/apartment-inquiries', { params }).then(unwrap);
  }

  updateInquiry(id, status) {
    return api.patch(`/admin/apartment-inquiries/${id}`, { status }).then(unwrap);
  }

  createRentalRequest(apartmentId, data) {
    return api.post(`/apartments/${apartmentId}/rental-requests`, data).then(unwrap);
  }

  getMyRentalRequests() {
    return api.get('/rental-requests/mine').then(unwrap);
  }

  getAdminRentalRequests(params = {}) {
    return api.get('/admin/rental-requests', { params }).then(unwrap);
  }

  updateAdminRentalRequest(id, data) {
    return api.patch(`/admin/rental-requests/${id}`, data).then(unwrap);
  }

  recordLandlordPayout(id, data) {
    return api.patch(`/admin/rental-requests/${id}/payout`, data).then(unwrap);
  }

  getAssignedRentalRequests() {
    return api.get('/agents/rental-requests').then(unwrap);
  }

  updateAssignedTour(id, data) {
    return api.patch(`/agents/rental-requests/${id}/tour`, data).then(unwrap);
  }
}

export default new ApartmentService();
