/*
This service sends sign-in, verification, registration, password-reset, and preference requests.
AI contribution: 66%; Personal effort: 34%.
AI helped me trace the account flow from login through verification and recovery.
I learned to keep authentication actions explicit and easy to follow.
*/

import api from './api';

export const login = (creds) => api.post('/auth/login', creds).then(r => r.data.data);
export const verifyLogin = (data) => api.post('/auth/login/verify', data).then(r => r.data.data);
export const register = (data) => api.post('/auth/register', data).then(r => r.data);
export const resendVerification = (data) => api.post('/auth/resend', data).then(r => r.data);
export const forgotPassword = (data) => api.post('/auth/forgot', data).then(r => r.data);
export const resetPassword = (data) => api.post('/auth/reset', data).then(r => r.data);

export default { login, verifyLogin, register, resendVerification, forgotPassword, resetPassword };

export const getMe = () => api.get('/auth/me').then((r) => r.data.user);
export const savePreferences = (prefs) => api.patch('/auth/preferences', prefs).then((r) => r.data.user);
