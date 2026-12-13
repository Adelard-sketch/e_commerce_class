/*
This page starts a password reset request.
AI contribution: 16%; Personal effort: 84%.
I used AI to make the recovery request clear and calm.
People need to know what happens after they ask to reset a password.
*/

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import '../styles/auth.css';
import '../styles/login.css';
import authService from '../services/auth.service';
import { useTranslation } from '../hooks/useTranslation';
import logo from '../assets/yangu-shop-symbol-primary.svg';

export default function Forgot() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email || !email.includes('@')) return setError(t('Please enter a valid email'));
    setLoading(true);
    console.log('Requesting password reset for:', email);
    try {
      const res = await authService.forgotPassword({ email });
      console.log('Forgot password response:', res);
      setMessage(res.message || t('Check your email for reset instructions'));
    } catch (err) {
      const errorMsg = err?.response?.data?.message || err.message || 'Request failed';
      console.error('Forgot password error:', errorMsg);
      setError(errorMsg);
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page login-page">
      <div className="auth-card login-card">
        <div className="auth-logo">
          <img src={logo} alt={t('YanguShop')} className="logo-image" />
        </div>

        <h2>{t('Forgot password')}</h2>
        <p className="lead">{t('Enter your email and we\'ll send reset instructions.')}</p>

        <form onSubmit={submit}>
          <div className="form-group">
            <label className="ys-sr-only" htmlFor="forgot-email">{t('Email Address *')}</label>
            <input
              id="forgot-email"
              className="form-control"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder={t('Enter your email')}
              autoComplete="email"
              required
            />
          </div>

          {error && <div className="alert-error" role="alert">{error}</div>}
          {message && <div className="alert-success" role="status">{message}</div>}

          <button className="btn-auth" type="submit" disabled={loading}>
            {loading ? t('Sending...') : t('Send Reset Email')}
          </button>

          <div className="auth-footer">
            <span>{t('Remembered your password?')}</span>
            <Link to="/login" className="auth-link">{t('Sign in')}</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
