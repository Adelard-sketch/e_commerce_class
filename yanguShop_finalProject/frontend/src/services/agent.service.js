/*
This service retrieves an agent profile, dashboard totals, and referral records.
AI contribution: 38%; Personal effort: 62%.
AI helped me check the request options used for agent dashboard data.
I learned that small service functions are easier to maintain when each has one clear job.
*/

import api from './api';

export const agentService = {
  getMyProfile: async () => {
    const response = await api.get('/user');
    return response.data;
  },

  getDashboardData: async (signal) => {
    const response = await api.get('/agents/dashboard', { signal });
    return response.data;
  },

  getReferrals: async (params = {}, signal) => {
    const response = await api.get('/agents/referrals', { params, signal });
    return response.data;
  },

};

export default agentService;
