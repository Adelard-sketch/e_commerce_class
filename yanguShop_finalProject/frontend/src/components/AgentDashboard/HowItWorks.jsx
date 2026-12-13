import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';

const HowItWorks = ({ commissionRate }) => {
  const { t } = useTranslation();
  return (
    <div className="how-it-works">
      <h3>{t('How It Works')}</h3>
      <div className="steps-grid">
        <div className="step">
          <div className="step-number">1</div>
          <h4>{t('Share Your Code')}</h4>
          <p>{t('Share your unique promo code with customers via WhatsApp, SMS, or email')}</p>
        </div>
        <div className="step">
          <div className="step-number">2</div>
          <h4>{t('Customer Uses Code')}</h4>
          <p>{t('Customers enter your code at checkout to get a discount')}</p>
        </div>
        <div className="step">
          <div className="step-number">3</div>
          <h4>{t('Earn Commission')}</h4>
          <p>{t('You earn {commissionRate}% commission on the order amount', { commissionRate: commissionRate })}</p>
        </div>
        <div className="step">
          <div className="step-number">4</div>
          <h4>{t('Track Your Earnings')}</h4>
          <p>{t('Review commissions calculated from paid referred orders in your dashboard')}</p>
        </div>
      </div>
    </div>
  );
};

export default React.memo(HowItWorks);
