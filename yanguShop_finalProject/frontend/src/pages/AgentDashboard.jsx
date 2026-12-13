/*
This page shows agents their sales and referrals.
AI contribution: 84%; Personal effort: 16%.
AI helped me connect referrals and sales to agent progress.
Agents need clear totals to understand how their work is going.
*/

import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Store, Receipt } from 'lucide-react';
import './AgentDashboard.css';
import { ErrorAlert, PageHeader, PageLoader } from '../components/ui';
import agentService from '../services/agent.service';
import ProfileCard from '../components/AgentDashboard/ProfileCard';
import PromoCodeSection from '../components/AgentDashboard/PromoCodeSection';
import StatsGrid from '../components/AgentDashboard/StatsGrid';
import ReferralsSection from '../components/AgentDashboard/ReferralsSection';
import HowItWorks from '../components/AgentDashboard/HowItWorks';
import RentalRequests from '../components/AgentDashboard/RentalRequests';
import { useTranslation } from '../hooks/useTranslation';

function AgentDashboard() {
  const { t } = useTranslation();
  const [agentData, setAgentData] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [referralsError, setReferralsError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastRefresh, setLastRefresh] = useState(0);
  const abortControllerRef = React.useRef(null);

  // Load agent dashboard data with request cancellation
  const loadDashboardData = useCallback(async (isRefresh = false) => {
    // Cancel previous request if still pending
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      setReferralsError('');

      // Load dashboard data first - this is critical
      const dashboardResponse = await agentService.getDashboardData(signal);
      
      // Check if request was cancelled before updating state
      if (!signal.aborted) {
        setAgentData({
          name: dashboardResponse.agent.name,
          email: dashboardResponse.agent.email,
          phone: dashboardResponse.agent.phone,
          businessName: dashboardResponse.agent.businessName,
          status: dashboardResponse.agent.status,
          active: dashboardResponse.agent.active,
          joinDate: new Date(dashboardResponse.agent.joinDate),
          commissionRate: dashboardResponse.agent.commissionRate,
          promoCode: dashboardResponse.promo?.code || 'No promo code assigned',
          hasPromoCode: !!dashboardResponse.promo?.code,
          totalReferrals: dashboardResponse.stats.totalReferrals,
          earningsByCurrency: dashboardResponse.stats.earningsByCurrency || {},
          pendingByCurrency: dashboardResponse.stats.pendingByCurrency || {},
          avgCommissionByCurrency: dashboardResponse.stats.avgCommissionByCurrency || {}
        });
      }

      // Load referrals separately - non-critical
      try {
        const referralsResponse = await agentService.getReferrals({ limit: 20 }, signal);
        if (!signal.aborted) {
          setReferrals(referralsResponse.referrals || []);
        }
      } catch (referralErr) {
        // Don't log abort errors
        if (referralErr.name !== 'AbortError') {
          if (process.env.NODE_ENV === 'development') {
            console.warn('Failed to load referrals, continuing without them:', referralErr);
          }
        }
        if (!signal.aborted) {
          setReferrals([]);
          setReferralsError(referralErr?.response?.data?.message || referralErr.message || 'Unable to load referrals.');
        }
      }
    } catch (err) {
      // Don't log abort errors
      if (err.name === 'AbortError') {
        if (process.env.NODE_ENV === 'development') {
          console.log('Dashboard request cancelled');
        }
        return;
      }
      if (process.env.NODE_ENV === 'development') {
        console.error('Error loading dashboard data:', err);
      }
      const errorMsg = err?.response?.data?.message || err.message || 'Failed to load dashboard data. Please try again.';
      if (!signal.aborted) {
        setError(errorMsg);
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // Role access is enforced by the route guard and by the API (role:agent middleware).
  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Cleanup AbortController on component unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Memoized refresh handler with debouncing (prevent rapid clicks)
  const handleRefresh = useCallback(() => {
    const now = Date.now();
    if (now - lastRefresh < 2000) {
      return; // Prevent refresh if clicked within 2 seconds
    }
    setLastRefresh(now);
    loadDashboardData(true);
  }, [lastRefresh]);

  // Memoized copy code handler
  const handleCopyCode = useCallback(() => {
    if (agentData.hasPromoCode) {
      const text = agentData.promoCode;
      
      // Try modern Clipboard API first
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(() => {
            setCopiedCode(true);
            setTimeout(() => setCopiedCode(false), 2000);
          })
          .catch(() => {
            // Fallback if writeText fails
            copyToClipboardFallback(text);
          });
      } else {
        // Fallback for older browsers or non-HTTPS contexts
        copyToClipboardFallback(text);
      }
    }
  }, [agentData]);

  const copyToClipboardFallback = (text) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    
    try {
      textarea.select();
      document.execCommand('copy');
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (err) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Failed to copy to clipboard:', err);
      }
    } finally {
      document.body.removeChild(textarea);
    }
  };

  if (loading) return <PageLoader label={t('Loading your agent dashboard…')} />;

  if (error || !agentData) {
    const pending = /pending|approval|required|forbidden|access/i.test(error || '');
    return (
      <div>
        <PageHeader title={t('Agent dashboard')} />
        <ErrorAlert message={error || t('Your agent dashboard is not available.')} onRetry={() => loadDashboardData()} />
        {pending && (
          <div className="ys-alert ys-alert-info" style={{ marginTop: 16 }}>
            <span>
              {t('Your agent account must be approved by an administrator before the dashboard opens. Haven\'t applied yet?')} <Link className="ys-link" to="/agent/apply">{t('Apply as an agent')}</Link>.
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="agent-dashboard">
      <PageHeader
        title={t('Agent dashboard')}
        subtitle={t('Track your referrals, commissions and promo code performance.')}
        actions={(
          <button type="button" className="ys-btn ys-btn-secondary" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw size={16} /> {refreshing ? t('Refreshing…') : t('Refresh')}
          </button>
        )}
      />

      {/* Profile Card */}
      <ProfileCard agentData={agentData} />

      {/* Promo Code Section */}
      <PromoCodeSection 
        agentData={agentData} 
        copiedCode={copiedCode} 
        onCopyCode={handleCopyCode}
      />

      {/* Stats Grid */}
      <StatsGrid agentData={agentData} />

      <RentalRequests />

      {/* Referrals Section */}
      <ReferralsSection 
        referrals={referrals} 
        commissionRate={agentData.commissionRate}
        error={referralsError}
      />

      {/* How It Works */}
      <HowItWorks commissionRate={agentData.commissionRate} />

      <div className="ys-page-actions" style={{ marginTop: 24 }}>
        <Link className="ys-btn ys-btn-primary" to="/shop"><Store size={16} /> {t('Browse products')}</Link>
        <Link className="ys-btn ys-btn-secondary" to="/orders"><Receipt size={16} /> {t('My orders')}</Link>
      </div>
    </div>
  );
}

// Memoize component to prevent unnecessary re-renders
export default React.memo(AgentDashboard);
