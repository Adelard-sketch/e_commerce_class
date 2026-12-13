import React from 'react';
import { Users, Wallet, Hourglass, TrendingUp } from 'lucide-react';
import { formatTotals } from '../../utils/money';
import { StatCard } from '../ui';
import { useTranslation } from '../../hooks/useTranslation';

const StatsGrid = ({ agentData }) => {
  const { t } = useTranslation();
  return (<div className="ys-stats" style={{ marginTop: 24 }}>
    <StatCard icon={Users} label={t('Referrals')} value={agentData.totalReferrals || 0} hint={t('Customers referred')} />
    <StatCard icon={Wallet} tone="green" label={t('Total earnings')} value={formatTotals(agentData.earningsByCurrency)} hint={t('From paid orders')} />
    <StatCard icon={Hourglass} tone="orange" label={t('Pending earnings')} value={formatTotals(agentData.pendingByCurrency)} hint={t('From unpaid orders')} />
    <StatCard icon={TrendingUp} tone="purple" label={t('Avg. commission')} value={formatTotals(agentData.avgCommissionByCurrency)} hint={t('Per referral')} />
  </div>);
};

export default React.memo(StatsGrid);
