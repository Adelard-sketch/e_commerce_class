import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import authService, { getMe } from '../services/auth.service';
import { setAuthToken } from '../services/api';
import { CartContext } from './CartContext';

export const AuthContext = createContext();

function readUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const cart = useContext(CartContext);
  const clearCart = cart?.clear;

  useEffect(() => {
    setAuthToken(token || null);
  }, [token]);

  // `fresh` marks a user object that just came from the server (login or /auth/me), so its saved
  // preferences (language, currency, city) can be applied; it is never written to storage.
  const storeUser = useCallback((next, fresh = false) => {
    setUser(next ? { ...next, _fresh: fresh } : null);
    if (next) {
      const { _fresh, ...plain } = next;
      localStorage.setItem('user', JSON.stringify(plain));
    }
  }, []);

  const saveSession = useCallback((res) => {
    setToken(res.token);
    storeUser(res.user, true);
    localStorage.setItem('token', res.token);
    setAuthToken(res.token);
  }, [storeUser]);

  const updateUser = useCallback((next) => storeUser(next, false), [storeUser]);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setAuthToken(null);
  }, []);

  const login = useCallback(async (creds) => {
    const res = await authService.login(creds);
    // When a one-time login code was sent, the token arrives from verifyLogin instead.
    if (res && res.needCode) return res;
    // The guest cart is kept so shoppers can sign in at checkout without losing it.
    saveSession(res);
    return res;
  }, [saveSession]);

  const verifyLogin = useCallback(async (data) => {
    const res = await authService.verifyLogin(data);
    if (res && res.token) saveSession(res);
    return res;
  }, [saveSession]);

  const register = useCallback(async (data) => {
    const res = await authService.register(data);
    if (res && res.token) saveSession(res);
    return res;
  }, [saveSession]);

  const resendVerification = useCallback(
    (data) => authService.resendVerification(data),
    [],
  );

  const logout = useCallback(() => {
    clearSession();
    // Clear the cart on logout so the next person on a shared device starts fresh.
    clearCart?.();
  }, [clearSession, clearCart]);

  // Refresh the profile once per visit so preferences saved on another device are used.
  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    getMe().then((fresh) => { if (fresh) storeUser(fresh, true); }).catch(() => {});
  }, [storeUser]);

  // An expired or revoked token (401 from the API) signs the user out everywhere.
  useEffect(() => {
    const onExpired = () => clearSession();
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, token, login, verifyLogin, logout, register, resendVerification, updateUser }),
    [user, token, login, verifyLogin, logout, register, resendVerification, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
