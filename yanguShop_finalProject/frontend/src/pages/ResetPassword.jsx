/*
This page sets a new password from a reset link.
AI contribution: 17%; Personal effort: 83%.
AI helped me make the reset-link flow easier to understand.
Expired and valid reset links need different guidance.
*/

import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import '../styles/auth.css';
import '../styles/login.css';
import authService from '../services/auth.service';
import { useTranslation } from '../hooks/useTranslation';
import logo from '../assets/yangu-shop-symbol-primary.svg';

export default function ResetPassword() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const qEmail = searchParams.get('email') || '';
    const qToken = searchParams.get('token') || '';
    setEmail(decodeURIComponent(qEmail));
    setToken(qToken);
    console.log('Reset page loaded with:', { email: decodeURIComponent(qEmail), tokenLength: qToken.length });
  }, [searchParams]);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!email || !token) return setError(t('Missing token or email'));
    if (!password) return setError(t('Enter a new password'));
    if (password !== confirm) return setError(t('Passwords do not match'));
    setLoading(true);
    try {
      console.log('Submitting reset with:', { email, tokenLength: token.length, password: '****' });
      const res = await authService.resetPassword({ email, token, password });
      console.log('Reset success response:', res);
      
      // Show success message before redirecting
      setSuccess(t('Password reset successful! Redirecting to login...'));
      setError(null);
      // Delay redirect slightly to let user see the success
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err) {
      const errorMessage = err?.response?.data?.message || err.message || 'Reset failed';
      console.error('Reset error:', errorMessage);
      setError(errorMessage);
      setSuccess(null);
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page login-page">
      <div className="auth-card login-card">
        <div className="auth-logo">
          <img src={logo} alt={t('YanguShop')} className="logo-image" />
        </div>

        <h2>{t('Reset password')}</h2>
        <p className="lead">{t('Enter a new password for your account.')}</p>

        <form onSubmit={submit}>
          <div className="form-group">
            <label className="ys-sr-only" htmlFor="reset-email">{t('Email Address *')}</label>
            <input
              id="reset-email"
              className="form-control"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder={t('Enter your email')}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label className="ys-sr-only" htmlFor="reset-password">{t('New Password *')}</label>
            <input
              id="reset-password"
              className="form-control"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={t('New Password *')}
              autoComplete="new-password"
              required
            />
          </div>

          <div className="form-group">
            <label className="ys-sr-only" htmlFor="reset-confirm-password">{t('Confirm Password *')}</label>
            <input
              id="reset-confirm-password"
              className="form-control"
              type="password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              placeholder={t('Confirm Password *')}
              autoComplete="new-password"
              required
            />
          </div>

          {error && <div className="alert-error" role="alert">{error}</div>}
          {success && <div className="alert-success" role="status">{success}</div>}

          <button className="btn-auth" type="submit" disabled={loading}>
            {loading ? t('Resetting...') : t('Reset Password')}
          </button>

          <div className="auth-footer">
            <Link to="/login" className="auth-link">{t('Sign in')}</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
