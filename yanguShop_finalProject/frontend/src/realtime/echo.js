import { API_URL } from '../config/runtime';
import { getPublicConfig } from '../services/locale.service';

/*
 * WebSocket connection for live chat (Laravel Echo + Pusher protocol: works with Laravel Reverb
 * or Pusher Channels). Loaded only for signed-in users, in its own chunk, so the storefront
 * bundle does not grow. When the server has no WebSocket service configured, getEcho() resolves
 * to null and the chat refreshes itself every few seconds instead.
 */
let echoPromise = null;
let echoToken = null;
let realtimeInfo = { driver: 'polling', pollInterval: 4 };
const listeners = new Set();
let state = 'idle';

function setState(next) {
  state = next;
  listeners.forEach((fn) => fn(next));
}

export function onConnectionState(fn) {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

export function getRealtimeInfo() {
  return realtimeInfo;
}

export function getEcho(token) {
  if (!token) return Promise.resolve(null);
  if (echoPromise && echoToken === token) return echoPromise;
  disconnectEcho();
  echoToken = token;
  echoPromise = getPublicConfig()
    .then(async (cfg) => {
      realtimeInfo = cfg?.realtime || realtimeInfo;
      if (!realtimeInfo || realtimeInfo.driver === 'polling' || !realtimeInfo.key) {
        setState('polling');
        return null;
      }
      const [{ default: Echo }, { default: Pusher }] = await Promise.all([import('laravel-echo'), import('pusher-js')]);
      window.Pusher = Pusher;
      const common = {
        key: realtimeInfo.key,
        authEndpoint: `${API_URL}/broadcasting/auth`,
        auth: { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
      };
      const options = realtimeInfo.driver === 'reverb'
        ? {
          ...common,
          broadcaster: 'reverb',
          wsHost: realtimeInfo.host,
          wsPort: realtimeInfo.port,
          wssPort: realtimeInfo.port,
          forceTLS: realtimeInfo.scheme === 'https',
          enabledTransports: ['ws', 'wss'],
        }
        : { ...common, broadcaster: 'pusher', cluster: realtimeInfo.cluster, forceTLS: true };
      const echo = new Echo(options);
      const connection = echo.connector?.pusher?.connection;
      if (connection) {
        setState(connection.state);
        connection.bind('state_change', ({ current }) => {
          setState(current);
          window.__YS_SOCKET_ID__ = current === 'connected' ? echo.socketId() : null;
        });
      }
      return echo;
    })
    .catch(() => {
      setState('polling');
      return null;
    });
  return echoPromise;
}

export function disconnectEcho() {
  if (echoPromise) {
    echoPromise.then((echo) => echo && echo.disconnect()).catch(() => {});
  }
  echoPromise = null;
  echoToken = null;
  window.__YS_SOCKET_ID__ = null;
  setState('idle');
}
