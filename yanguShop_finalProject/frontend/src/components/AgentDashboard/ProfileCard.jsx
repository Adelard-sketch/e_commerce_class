import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';

const ProfileCard = ({ agentData }) => {
  const { t } = useTranslation();
  return (
    <div className="dashboard-card profile-card">
      <div className="profile-header">
        <div className="profile-avatar">
          {agentData.name.charAt(0).toUpperCase()}
        </div>
        <div className="profile-info">
          <h2>{agentData.name}</h2>
          <p className="profile-status">
            <span className={`status-badge status-${agentData.status === 'approved' ? 'active' : 'inactive'}`}>
              {agentData.status === 'approved' ? '✓' : '○'} {agentData.status === 'approved' ? t('Active') : t('Inactive')} {t('Agent')}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default React.memo(ProfileCard);
