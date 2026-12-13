/*
This page collects onboarding details from agents.
AI contribution: 22%; Personal effort: 78%.
I asked AI to make each onboarding step feel straightforward.
Small, clear steps make profile setup less stressful.
*/

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import './AgentOnboard.css';
import { createAdminAgentApplication } from '../services/admin.service';
import { useTranslation } from '../hooks/useTranslation';

export default function AgentOnboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    whatsapp: '',
  });


  React.useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== 'admin') {
      navigate('/dashboard');
      return;
    }
  }, [user, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.name || !formData.email || !formData.phone) {
      setError(t('Name, email, and phone are required'));
      return;
    }

    try {
      setLoading(true);
      await createAdminAgentApplication(formData);
      setSuccess(t('Agent application created and waiting for approval.'));
      
      setTimeout(() => {
        navigate('/admin/agents');
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.message || t('Failed to create agent'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="agent-onboard">
      <div className="onboard-header">
        <h1>{t('Create New Agent')}</h1>
        <p>{t('Add an existing customer as an agent applicant. They become an agent after approval.')}</p>
      </div>

      <div className="onboard-container">
        <form onSubmit={handleSubmit} className="onboard-form simple">
          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <div className="form-group">
            <label htmlFor="name">{t('Agent Name *')}</label>
            <input
              id="name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder={t('John Doe')}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">{t('Email Address *')}</label>
            <input
              id="email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="john@example.com"
              required
            />
          </div>

            <div className="form-group">
              <label htmlFor="phone">{t('Phone Number *')}</label>
              <input
                id="phone"
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder={t('+243 9XX XXX XXX')}
                required
              />
            </div>

          <div className="form-group">
            <label htmlFor="address">{t('Address')}</label>
            <input
              id="address"
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
              placeholder={t('Street address, city, region')}
            />
          </div>

            <div className="form-group">
              <label htmlFor="whatsapp">{t('WhatsApp Number')}</label>
              <input
                id="whatsapp"
                type="tel"
                name="whatsapp"
                value={formData.whatsapp}
                onChange={handleChange}
                placeholder={t('+243 9XX XXX XXX or same as phone')}
              />
            </div>

          <div className="info-box">
            <p>{t('A matching customer account is required')}</p>
            <p>{t('A promo code is created after approval')}</p>
            <p>{t('The customer can access the agent dashboard after approval')}</p>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/admin/agents')}
              disabled={loading}
            >
              {t('Cancel')}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? t('Creating...') : t('Create Agent')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
