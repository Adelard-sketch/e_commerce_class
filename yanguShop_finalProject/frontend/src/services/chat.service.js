/*
This service sends chat messages and retrieves conversations, unread counts, and typing updates.
AI contribution: 95%; Personal effort: 5%.
AI helped me follow the conversation flow, including read state and message history.
I learned that live chat depends on clear message and conversation states.
*/

import api from './api';

/* Live chat API (customer ↔ YanguShop support). */
const chatService = {
  list: (params = {}) => api.get('/chats', { params }).then((r) => r.data),
  unreadCount: () => api.get('/chats/unread-count').then((r) => r.data),
  create: ({ subject, category, message, userId }) => api.post('/chats', { subject, category, message, userId }).then((r) => r.data),
  get: (id) => api.get(`/chats/${id}`).then((r) => r.data),
  older: (id, before, limit = 30) => api.get(`/chats/${id}/messages`, { params: { before, limit } }).then((r) => r.data),
  newer: (id, after) => api.get(`/chats/${id}/messages`, { params: { after, limit: 100 } }).then((r) => r.data),
  send: (id, body) => api.post(`/chats/${id}/messages`, { body }).then((r) => r.data),
  markRead: (id) => api.post(`/chats/${id}/read`).then((r) => r.data),
  typing: (id) => api.post(`/chats/${id}/typing`).then((r) => r.data),
  update: (id, data) => api.patch(`/chats/${id}`, data).then((r) => r.data.conversation),
};

export default chatService;
