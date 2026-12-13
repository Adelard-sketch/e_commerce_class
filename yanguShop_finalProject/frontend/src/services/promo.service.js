/*
This service validates promo codes and calculates discounts in the order currency.
AI contribution: 69%; Personal effort: 31%.
AI helped me verify the percentage and fixed-value discount paths.
I learned to cap fixed discounts at the cart total and respect currency conversion.
*/

import api from './api';
import { convertAmount, formatMoney, roundMoney } from '../utils/money';
import { t } from '../i18n/config';

const BASE_URL = '/promo';

/**
 * Promo Code Service
 * Handles validation and retrieval of promo codes from the backend
 */
export const promoService = {
  /**
   * Validate a promo code
   * @param {string} code - The promo code to validate
   * @returns {Promise} Promo details including discount, discountType, etc.
   * @throws {Error} If promo is invalid, expired, or limit reached
   */
  validatePromoCode: async (code) => {
    try {
      if (!code || code.trim() === '') {
        throw new Error(t('Please enter a promo code'));
      }

      const response = await api.get(`${BASE_URL}/validate/${encodeURIComponent(code.trim().toUpperCase())}`);
      return response.data;
    } catch (error) {
      // Handle different error scenarios
      const message = error?.response?.data?.message || error?.message || t('Invalid promo code');
      const errorObj = new Error(message);
      errorObj.status = error?.response?.status;
      throw errorObj;
    }
  },

  /**
   * Calculate discount amount based on promo details
   * @param {number} total - Total cart amount
   * @param {object} promo - Promo object with discount and discountType
   * @returns {number} Discount amount
   */
  calculateDiscount: (total, promo, currency = 'USD', usdToCdf = null) => {
    if (!promo || !promo.discount) return 0;

    if (promo.discountType === 'percentage') {
      return roundMoney((total * promo.discount) / 100, currency);
    }
    if (promo.discountType === 'fixed') {
      // A fixed discount is defined in the promo's own currency and converted with the same
      // exchange rate as the order. The server applies the authoritative amount.
      const amount = convertAmount(promo.discount, promo.currency || 'USD', currency, usdToCdf);
      return amount === null ? 0 : Math.min(amount, total);
    }

    return 0;
  },

  /**
   * Get discount description for display
   * @param {object} promo - Promo object with discount and discountType
   * @returns {string} Human-readable discount description
   */
  getDiscountDescription: (promo) => {
    if (!promo || !promo.discount) return '';

    if (promo.discountType === 'percentage') {
      return t('{value}% off', { value: promo.discount });
    } else if (promo.discountType === 'fixed') {
      return t('{value} off', { value: formatMoney(promo.discount, promo.currency || 'USD') });
    }

    return '';
  }
};

export default promoService;
