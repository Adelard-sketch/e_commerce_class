import React from 'react';
import { formatMoney } from '../../utils/money';
import { useTranslation } from '../../hooks/useTranslation';

const ReferralsSection = ({ referrals, commissionRate, error }) => {
  const { t } = useTranslation();
  return (
    <div className="dashboard-card referrals-card">
      <h3>{t('Your Referral Sales')}</h3>
      <p className="section-subtitle">{t('Track customers who used your promo code')}</p>

      {error ? (
        <div className="empty-state" role="alert">
          <p>{error}</p>
        </div>
      ) : referrals.length === 0 ? (
        <div className="empty-state">
          <p>{t('No referrals yet. Start sharing your code to earn commissions!')}</p>
        </div>
      ) : (
        <div className="referrals-list">
          {referrals.map((referral, idx) => (
            <div key={idx} className="referral-item">
              <div className="referral-info">
                <p className="referral-name">{referral.customerName}</p>
                <p className="referral-date">{new Date(referral.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="referral-amount">
                <p className="amount">{formatMoney(referral.amount, referral.currency)}</p>
                <p className="commission">{t('{money} commission', { money: formatMoney(Number(referral.amount) * (commissionRate / 100), referral.currency) })}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default React.memo(ReferralsSection);
