/*
This service starts payments and checks their current status with the API.
AI contribution: 60%; Personal effort: 40%.
AI helped me review how payment errors are turned into clear messages.
I learned to keep payment feedback useful without hiding a failed request.
*/

import api from './api';
import { t as tr } from '../i18n/config';

const paymentService = {
  initiatePayment: async ({ amount, currency, order = null, rentalBooking = null, redirectUrl = null, method = null }) => {
    try {
      const res = await api.post('/payments/initiate', { amount, currency, order, rentalBooking, redirectUrl, method });
      return res.data; // { paymentId, checkoutUrl, status }
    } catch (err) {
      throw new Error(err.response?.data?.message || tr('Failed to initiate payment'));
    }
  },

  getPaymentStatus: async (paymentId) => {
    try {
      const res = await api.get(`/payments/${paymentId}/status`);
      return res.data;
    } catch (err) {
      throw new Error(err.response?.data?.message || tr('Failed to fetch payment status'));
    }
  }
};

export default paymentService;
