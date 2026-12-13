/*
This client configures API requests, session headers, expired-login events, and request caching.
AI contribution: 86%; Personal effort: 14%.
AI helped me trace how authentication, language, and duplicate requests are handled.
I learned to keep shared request behavior consistent for every feature.
*/

import axios from 'axios';
import { API_URL } from '../config/runtime';
import { getCurrentLanguage } from '../i18n/config';

const api = axios.create({
	baseURL: API_URL,
	headers: { Accept: 'application/json' },
	timeout: 30000,
});

// Every request carries the visitor's language, so validation and API messages come back
// in French, English or Swahili, and the WebSocket id so live events skip the sender.
api.interceptors.request.use((config) => {
	config.headers = config.headers || {};
	config.headers['X-Locale'] = getCurrentLanguage();
	const socketId = typeof window !== 'undefined' ? window.__YS_SOCKET_ID__ : null;
	if (socketId) config.headers['X-Socket-ID'] = socketId;
	return config;
});

const storedToken = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
if (storedToken) api.defaults.headers.common.Authorization = `Bearer ${storedToken}`;

api.interceptors.response.use(
	(res) => res,
	(err) => {
		// A rejected token means the session is over: let the auth context sign the user out.
		const hadToken = Boolean(err?.config?.headers?.Authorization);
		if (err?.response?.status === 401 && hadToken && typeof window !== 'undefined') {
			window.dispatchEvent(new Event('auth:expired'));
		}
		return Promise.reject(err);
	}
);

/* Request de-duplication: identical requests in flight share one promise, and successful
 * responses are reused for 30 seconds. Prevents duplicate API calls from sibling components. */
const requestCache = new Map();
const pendingRequests = new Map();

export function withRequestDedup(key, promiseFn, ttl = 30000) {
	if (pendingRequests.has(key)) return pendingRequests.get(key);

	const cached = requestCache.get(key);
	if (cached && Date.now() - cached.timestamp < ttl) return Promise.resolve(cached.data);
	requestCache.delete(key);

	const promise = promiseFn()
		.then((data) => {
			requestCache.set(key, { data, timestamp: Date.now() });
			pendingRequests.delete(key);
			return data;
		})
		.catch((err) => {
			pendingRequests.delete(key);
			throw err;
		});

	pendingRequests.set(key, promise);
	return promise;
}

export function clearRequestCache(prefix = '') {
	[...requestCache.keys()].forEach((key) => { if (key.startsWith(prefix)) requestCache.delete(key); });
}

export function setAuthToken(token) {
	if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`;
	else delete api.defaults.headers.common.Authorization;
}

export default api;
