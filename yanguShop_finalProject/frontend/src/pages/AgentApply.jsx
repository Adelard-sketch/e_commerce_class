/*
This page lets customers apply to become agents.
AI contribution: 18%; Personal effort: 82%.
I used AI to make the application short and easy to follow.
A simple form helps applicants finish without guessing.
*/

import React, { useState, useContext, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createAgent } from '../services/admin.service';
import { AuthContext } from '../context/AuthContext';
import './AgentApply.css';
import { useTranslation } from '../hooks/useTranslation';

export default function AgentApply() {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    occupation: '',
    socialLinks: '',
    about: '',
    password: '',
    confirm: '',
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Pre-fill from logged-in user
  useEffect(() => {
    if (user) {
      setForm(prev => ({
        ...prev,
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || '',
        occupation: user.occupation || '',
        socialLinks: user.socialLinks ? user.socialLinks.join(', ') : '',
      }));
    }
  }, [user]);

  const set = (field) => (e) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  if (!user) {
    return (
      <div className="aa-page">
        <div className="aa-card">
          <div className="aa-main">
            <div className="aa-main-hdr">
              <h2>{t('Sign in to apply')}</h2>
              <p>{t('Agent applications are linked to your YanguShop account. Sign in or create an account to continue.')}</p>
            </div>
            <div className="aa-actions">
              <Link className="aa-btn-submit" to="/login">{t('Sign in')}</Link>
              <Link className="aa-btn-submit" to="/register">{t('Create an account')}</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!user) {
      if (!form.password || form.password.length < 6)
        return setError(t('Password must be at least 6 characters.'));
      if (form.password !== form.confirm)
        return setError(t('Passwords do not match.'));
    }

    setLoading(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        address: form.address,
        occupation: form.occupation,
        about: form.about,
      };
      if (form.socialLinks) {
        payload.socialLinks = form.socialLinks
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
      }
      if (!user && form.password) {
        payload.password = form.password;
      }

      await createAgent(payload);
      setMessage(t('Application submitted! We\'ll review it and contact you within 2-3 business days.'));
      setForm(prev => ({
        ...prev,
        phone: '', address: '', occupation: '', socialLinks: '',
        about: '', password: '', confirm: '',
        ...(user ? {} : { name: '', email: '' }),
      }));
    } catch (err) {
      setError(err?.response?.data?.message || err.message || t('Failed to submit. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="aa-page">
      <div className="aa-card">
        {/* Side panel */}
        <aside className="aa-side" aria-hidden="true">
          <div className="aa-side-top">
            <div className="aa-brand">Yangu<span>Shop</span></div>
            <h3>{t('Join our agent network')}</h3>
            <p>{t('Earn commissions by selling YanguShop products in your area. No upfront cost required.')}</p>
            <ul className="aa-benefits">
              {[
                'Competitive commission rates',
                'Marketing materials provided',
                'Dedicated agent support',
                'Monthly payouts, no delays',
                'Grow at your own pace',
              ].map(b => (
                <li key={b}>
                  <div className="b-dot">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  {t(b)}
                </li>
              ))}
            </ul>
          </div>
          <p className="aa-side-note">
            {t('Applications are reviewed within 2-3 business days. We\'ll reach out via email or phone.')}
          </p>
        </aside>

        {/* Main form */}
        <div className="aa-main">
          <div className="aa-main-hdr">
            <h2>{t('Agent application')}</h2>
            <p>{t('Fill in the form below and our team will review your submission.')}</p>
          </div>

          {message && (
            <div className="aa-alert aa-alert-success">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="10" />
              </svg>
              {message}
            </div>
          )}
          {error && (
            <div className="aa-alert aa-alert-error">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
              </svg>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Personal info */}
            <SectionTitle label={t('Personal information')} />
            <div className="aa-row">
              <Field label={t('Full name *')} id="name">
                <input id="name" type="text" required value={form.name}
                  onChange={set('name')} placeholder={t('Your full name')} />
              </Field>
              <Field label={t('Email address *')} id="email">
                <input id="email" type="email" required value={form.email}
                  onChange={set('email')} placeholder="you@example.com" />
              </Field>
            </div>
            <div className="aa-row">
              <Field label={t('Phone number')} id="phone">
                <input id="phone" type="tel" value={form.phone}
                  onChange={set('phone')} placeholder={t('+243 9XX XXX XXX')} />
              </Field>
              <Field label={t('Operating address')} id="address">
                <input id="address" type="text" value={form.address}
                  onChange={set('address')} placeholder={t('Area / district you\'ll operate in')} />
              </Field>
            </div>

            {/* Account setup — only for guests */}
            {!user && (
              <>
                <SectionTitle label={t('Account setup')} className="aa-sec-gap" />
                <div className="aa-row">
                  <Field label={t('Password *')} id="password">
                    <input id="password" type="password" required value={form.password}
                      onChange={set('password')} placeholder={t('Min 6 characters')} />
                  </Field>
                  <Field label={t('Confirm password *')} id="confirm">
                    <input id="confirm" type="password" required value={form.confirm}
                      onChange={set('confirm')} placeholder={t('Repeat password')} />
                  </Field>
                </div>
              </>
            )}

            {/* Business details */}
            <SectionTitle label={t('Business details')} className="aa-sec-gap" />
            <div className="aa-row">
              <Field label={t('Occupation')} id="occupation">
                <input id="occupation" type="text" value={form.occupation}
                  onChange={set('occupation')} placeholder={t('e.g. Retailer / Distributor')} />
              </Field>
              <Field label={t('Social links')} id="socialLinks">
                <input id="socialLinks" type="text" value={form.socialLinks}
                  onChange={set('socialLinks')} placeholder={t('Facebook, Instagram URLs (comma-separated)')} />
              </Field>
            </div>
            <Field label={t('About / Experience')} id="about">
              <textarea id="about" rows={4} value={form.about}
                onChange={set('about')}
                placeholder={t('Tell us about your experience or why you\'d like to become an agent…')} />
            </Field>

            <div className="aa-actions">
              <button type="submit" className="aa-btn-submit" disabled={loading}>
                {loading ? (
                  <><span className="aa-spinner" /> {t('Submitting…')}</>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="10" />
                    </svg>
                    {t('Submit application')}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}


function SectionTitle({ label, className = '' }) {
  return (
    <div className={`aa-sec-title ${className}`}>
      <span className="aa-sec-dot" />
      {label}
    </div>
  );
}

function Field({ label, id, children }) {
  return (
    <div className="aa-field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}
