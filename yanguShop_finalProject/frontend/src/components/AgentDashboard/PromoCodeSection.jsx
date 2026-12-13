import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { ClipboardCopy, Mail, MessageCircle, Smartphone } from 'lucide-react';

const PromoCodeSection = ({ agentData, copiedCode, onCopyCode }) => {
  const { t, locale } = useTranslation();
  const shareText = encodeURIComponent(`Use my YanguShop promo code ${agentData.promoCode} when shopping.`);
  return (
    <div className="dashboard-card promo-card">
      <div className="promo-content">
        <h3>{t('Your Unique Promo Code')}</h3>
        <p className="promo-description">
          {t('Share this code with customers to earn commissions on their purchases')}
        </p>
        <div className="promo-code-display">
          <code className="promo-code-text">{agentData.promoCode}</code>
          <button
            className={`btn-copy ${copiedCode ? 'copied' : ''}`}
            onClick={onCopyCode}
          >
            {copiedCode ? t('Copied') : <><ClipboardCopy size={15} aria-hidden="true" /> {t('Copy Code')}</>}
          </button>
        </div>
        <div className="promo-details">
          <div className="detail-item">
            <strong>{t('Commission Rate:')}</strong>
            <span>{t('{commissionRate}% per sale', { commissionRate: agentData.commissionRate })}</span>
          </div>
          <div className="detail-item">
            <strong>{t('Business:')}</strong>
            <span>{agentData.businessName}</span>
          </div>
          <div className="detail-item">
            <strong>{t('Member Since:')}</strong>
            <span>{agentData.joinDate.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </div>
      </div>

      <div className="share-section">
        <p className="share-title">{t('Share Your Code')}</p>
        <div className="share-buttons">
          {agentData.hasPromoCode ? (
            <>
              <a className="share-btn" title={t('Share via WhatsApp')} aria-label={t('Share via WhatsApp')} href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noreferrer"><MessageCircle size={20} aria-hidden="true" /></a>
              <a className="share-btn" title={t('Share via SMS')} aria-label={t('Share via SMS')} href={`sms:?body=${shareText}`}><Smartphone size={20} aria-hidden="true" /></a>
              <a className="share-btn" title={t('Share via Email')} aria-label={t('Share via Email')} href={`mailto:?subject=YanguShop%20promo%20code&body=${shareText}`}><Mail size={20} aria-hidden="true" /></a>
            </>
          ) : <span className="share-title">{t('A promo code will appear after approval.')}</span>}
        </div>
      </div>
    </div>
  );
};

export default React.memo(PromoCodeSection);
