/*
This page authenticates shoppers and administrators.
AI contribution: 69%; Personal effort: 31%.
I used AI to handle sign-in and email verification states.
Each login step needs a message that explains what to do next.
*/

import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';
import logo from '../assets/yangu-shop-symbol-primary.svg';
import '../styles/auth.css';
import '../styles/login.css';

const Logo = () => {
  const { t } = useTranslation();
  return (<div className="auth-logo">
    <img src={logo} alt={t('YanguShop')} className="logo-image" />
  </div>
);
};

export default function Login() {
  const { t } = useTranslation();
  const { login, verifyLogin, resendVerification } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  const [email,         setEmail]         = useState('');
  const [password,      setPassword]      = useState('');
  const [needCode,      setNeedCode]      = useState(false);
  const [code,          setCode]          = useState('');
  const [loading,       setLoading]       = useState(false);
  const [codeLoading,   setCodeLoading]   = useState(false);
  const [error,         setError]         = useState(null);
  const [info,          setInfo]          = useState(null);
  const [canResendVerification, setCanResendVerification] = useState(false);

  useEffect(() => {
    if (location?.state?.message) {
      setInfo({ message: location.state.message, type: 'welcome' });
      if (location.state.email) setEmail(location.state.email);
      setCanResendVerification(Boolean(location.state.emailDeliveryFailed));
    } else if (location?.state?.from) {
      setInfo({ message: t('Please sign in to continue.'), type: 'notice' });
    }
  }, [location]);

  const redirectToDashboard = (userRole) => {
    const fromLocation = location.state?.from;
    const from = fromLocation?.pathname || null;
    const shoppingPages = ['/shop', '/search', '/category', '/product', '/cart', '/checkout', '/apartment', '/agent/apply', '/chat', '/orders'];
    
    // If user came from a shopping page, redirect them back there
    if (from && shoppingPages.some(p => from.startsWith(p))) {
      navigate(`${from}${fromLocation.search || ''}${fromLocation.hash || ''}`, { replace: true });
      return;
    }
    
    // Role-based dashboard redirection
    switch (userRole) {
      case 'admin': 
        navigate('/admin/dashboard', { replace: true }); 
        break;
      case 'agent': 
        navigate('/agent/dashboard', { replace: true }); 
        break;
      default: 
        // All customers (including users with no role or 'customer' role) go to customer dashboard
        navigate('/dashboard', { replace: true }); 
        break;
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null); setInfo(null);
    if (!email.includes('@')) return setError(t('Please enter a valid email address'));
    if (!password)            return setError(t('Please enter your password'));
    setLoading(true);
    try {
      const res = await login({ email, password });
      if (res?.needCode) {
        setNeedCode(true);
        setInfo({
          message: res.message || t('Verification code sent! Check your messages.'),
          type: res.emailDeliveryFailed ? 'notice' : 'verification',
        });
        return;
      }
      redirectToDashboard(res?.user?.role || res?.role);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || t('Login failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    if (code.length !== 6) return setError(t('Please enter the 6-digit verification code'));
    setCodeLoading(true); setError(null);
    try {
      const res = await verifyLogin({ email, code });
      if (res?.token && res?.user) {
        setInfo({ message: t('Verified! Redirecting you now…'), type: 'success' });
        setTimeout(() => redirectToDashboard(res.user.role), 1000);
      }
    } catch (err) {
      setError(err?.response?.data?.message || t('Invalid code. Please try again.'));
    } finally {
      setCodeLoading(false);
    }
  };

  const resendCode = async () => {
    setLoading(true);
    try {
      await login({ email, password });
      setInfo({ message: t('A new verification code has been sent.'), type: 'verification' });
    } catch {
      setError(t('Failed to resend code. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const resendWelcomeVerification = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await resendVerification({ email });
      setInfo({
        message: res?.data?.message || t('Verification code sent! Check your messages.'),
        type: res?.data?.emailDeliveryFailed ? 'notice' : 'verification',
      });
      setCanResendVerification(Boolean(res?.data?.emailDeliveryFailed));
    } catch (err) {
      setError(err?.response?.data?.message || t('Failed to resend code. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page login-page">
      <div className="auth-card login-card">

        <Logo />

        <h2>{needCode ? t('auth.verify') || t('Verify Your Identity') : t('auth.welcomeBack') || t('Welcome Back')}</h2>
        {!needCode && <p className="lead">{t('auth.signInContinue') || t('Sign in to your account to continue')}</p>}

        <form onSubmit={needCode ? submitCode : submit} noValidate>

          {/* Email */}
          <div className="form-group">
            <input
              className="form-control"
              type="email"
              placeholder={t('auth.email')}
              value={email}
              onChange={e => setEmail(e.target.value)}
              disabled={needCode}
              autoComplete="email"
              required
            />
          </div>

          {/* Password OR OTP */}
          {!needCode ? (
            <div className="form-group">
              <input
                className="form-control"
                type="password"
                placeholder={t('auth.password')}
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
          ) : (
            <div className="form-group">
              <input
                className="form-control otp-input"
                type="text"
                inputMode="numeric"
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="· · · · · ·"
                autoComplete="one-time-code"
                required
              />
              <button
                type="button"
                className="resend-link"
                onClick={resendCode}
                disabled={loading}
              >
                {loading ? t('Sending…') : t('auth.resendCode') || t('Resend Code')}
              </button>
            </div>
          )}

          {/* Alerts */}
          {error && <div className="alert-error">{error}</div>}
          {info && (
            <div className={`login-notice login-notice--${info.type || 'notice'}`} role="status">
              {info.message}
            </div>
          )}
          {canResendVerification && !needCode && (
            <button
              type="button"
              className="resend-link"
              onClick={resendWelcomeVerification}
              disabled={loading}
            >
              {loading ? t('Sending…') : t('Resend verification email')}
            </button>
          )}

          {/* Remember / Forgot */}
          {!needCode && (
            <div className="auth-row">
              <label><input type="checkbox" /> {t('auth.rememberMe')}</label>
              <Link to="/forgot">{t('auth.forgotPassword')}</Link>
            </div>
          )}

          {/* Submit */}
          <button className="btn-auth" type="submit" disabled={loading || codeLoading}>
            {needCode
              ? (codeLoading ? t('Verifying…') : t('auth.verifyCode') || t('Verify Code'))
              : (loading    ? t('Signing in…') : t('auth.login'))}
          </button>

          <div className="auth-footer">
            <span>{t('auth.noAccount')}</span>
            <Link to="/register" className="auth-link">{t('auth.register')}</Link>
          </div>

        </form>
      </div>
    </div>
  );
}
