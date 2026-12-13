/*
This service creates orders, loads order summaries, and formats dashboard results for display.
AI contribution: 82%; Personal effort: 18%.
AI helped me check the parallel dashboard requests and the formatted order fields.
I learned to keep displayed totals and status labels consistent with the order data.
*/

import api from './api';
import { formatMoney } from '../utils/money';
import { intlLocale } from '../i18n/config';

export const createOrder = async (data) => {
  const res = await api.post('/orders', data);
  return res.data;
};

export const getOrder = async (id) => {
  const res = await api.get(`/orders/${id}`);
  return res.data;
};

export const getUserOrders = async () => {
  const res = await api.get('/orders/user/my-orders');
  return Array.isArray(res.data) ? res.data : res.data?.orders || [];
};

export const getUserDashboard = async () => {
  const res = await api.get('/orders/user/dashboard');
  return res.data;
};

export const getOrderStats = async () => {
  try {
    const res = await api.get('/orders/stats');
    return res.data || {};
  } catch (err) {
    console.error('Failed to fetch order stats:', err);
    return {};
  }
};

export const getAllOrders = async (filters = {}) => {
  try {
    const res = await api.get('/orders', { params: filters });
    return res.data || { orders: [], pagination: {} };
  } catch (err) {
    console.error('Failed to fetch orders:', err);
    return { orders: [], pagination: {} };
  }
};

/* Combined Dashboard Fetch - Parallel calls to avoid multiple round-trips
 * Fetches both orders and stats in a single effect, cutting latency in half
 */
export const getDashboard = async (filters = {}) => {
  try {
    const [ordersRes, statsRes] = await Promise.all([
      api.get('/orders', { params: filters }),
      api.get('/orders/stats')
    ]);
    
    return {
      orders: ordersRes.data?.orders || [],
      pagination: ordersRes.data?.pagination || {},
      stats: statsRes.data || {}
    };
  } catch (err) {
    console.error('Failed to fetch dashboard data:', err);
    return { orders: [], pagination: {}, stats: {} };
  }
};

export const formatOrderForDisplay = (order) => {
  if (!order) return null;
  
  const getStatusColor = (status) => {
    const colors = {
      delivered: '#226b20',
      shipped: '#053262',
      confirmed: '#ef8121',
      pending: '#6b7280',
      cancelled: '#b42318',
    };
    return colors[status] || '#6b7280';
  };

  return {
    _id: order._id,
    orderNumber: order.orderNumber || `#${order._id?.slice(-8)?.toUpperCase() || 'UNKNOWN'}`,
    items: order.items || [],
    total: order.total || 0,
    status: order.status || 'pending',
    statusColor: getStatusColor(order.status),
    paymentMethod: order.paymentMethod || 'unknown',
    createdAt: order.createdAt,
    formattedDate: order.createdAt 
      ? new Date(order.createdAt).toLocaleDateString(intlLocale(), { 
          month: 'short', 
          day: 'numeric', 
          year: 'numeric' 
        })
      : '—',
    currency: order.currency,
    formattedTotal: formatMoney(order.total || 0, order.currency),
    shippingAddress: order.shippingAddress || {},
  };
};

export default { 
  createOrder, 
  getOrder,
  getUserOrders, 
  getUserDashboard,
  formatOrderForDisplay 
};
