/*
This page lets admins review exchange rates and conversions.
AI contribution: 76%; Personal effort: 24%.
AI helped me check rate updates and converted price displays.
Fresh exchange rates matter whenever a shopper changes currency.
*/

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Coins, RefreshCw } from 'lucide-react';
import { priceConversions, rateHistory, refreshExchangeRate, reviewConversions, setExchangeRate } from '../services/locale.service';
import { usePreferences } from '../context/PreferencesContext';
import { errorMessage, useToast } from '../context/ToastContext';
import { useTranslation } from '../hooks/useTranslation';
import { formatMoney } from '../utils/money';
import { Card, EmptyState, ErrorAlert, PageHeader, SkeletonRows, StatCard } from '../components/ui';

/* USD/CDF exchange rate (source + time) and review of prices converted from UGX. */
export default function AdminCurrency() {
  const { t, lang, locale } = useTranslation();
  const { notify } = useToast();
  const { refreshRate } = usePreferences();
  const [data, setData] = useState(null);
  const [conversions, setConversions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ rate: '', source: '' });
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState('');

  const when = (iso) => (iso ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '—');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [history, review] = await Promise.all([rateHistory(), priceConversions()]);
      setData(history);
      setConversions(review.conversions || []);
    } catch (err) {
      setError(errorMessage(err, t('Could not load exchange rates.')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setFormError('');
    const rate = Number(form.rate);
    if (!rate || rate < 1) { setFormError(t('Enter how many Congolese francs one US dollar is worth.')); return; }
    setBusy('save');
    try {
      await setExchangeRate({ rate, source: form.source.trim() || undefined });
      notify(t('Exchange rate saved.'), 'success');
      setForm({ rate: '', source: '' });
      refreshRate().catch(() => {});
      load();
    } catch (err) {
      setFormError(errorMessage(err, t('The exchange rate could not be saved.')));
    } finally {
      setBusy('');
    }
  };

  const refresh = async () => {
    setBusy('refresh');
    try {
      await refreshExchangeRate();
      notify(t('Exchange rate updated from the provider.'), 'success');
      refreshRate().catch(() => {});
      load();
    } catch (err) {
      notify(errorMessage(err, t('The provider could not be reached.')), 'error');
    } finally {
      setBusy('');
    }
  };

  const markReviewed = async (ids) => {
    setBusy('review');
    try {
      await reviewConversions(ids);
      notify(t('Marked as reviewed.'), 'success');
      load();
    } catch (err) {
      notify(errorMessage(err, t('Could not update the review list.')), 'error');
    } finally {
      setBusy('');
    }
  };

  const current = data?.current;
  const automatic = data?.providerSource && data.providerSource !== 'manual';
  const typeLabel = { product: t('Product'), apartment: t('Apartment'), deal: t('Deal'), promo: t('Promo code') };

  return (
    <div>
      <PageHeader
        title={t('Currency & exchange rate')}
        subtitle={t('Prices are set in CDF or USD. This rate is used for the approximate prices shown to visitors and for explicit conversions at checkout.')}
        actions={automatic && (
          <button type="button" className="ys-btn ys-btn-secondary" onClick={refresh} disabled={busy === 'refresh'}>
            <RefreshCw size={16} /> {busy === 'refresh' ? t('Updating…') : t('Update from provider')}
          </button>
        )}
      />
      <ErrorAlert message={error} onRetry={load} />

      <div className="ys-stats">
        <StatCard icon={Coins} label={t('Current rate')} value={loading ? '…' : current?.rate ? `1 USD = ${formatMoney(current.rate, 'CDF', { lang })}` : t('Not set')} hint={current?.fetchedAt ? t('Updated {time}', { time: when(current.fetchedAt) }) : ' '} />
        <StatCard icon={RefreshCw} tone={current?.fresh ? 'green' : 'orange'} label={t('Status')} value={loading ? '…' : current?.fresh ? t('Up to date') : t('Out of date')} hint={t('Checkout refuses conversions with a rate older than 72 hours.')} />
        <StatCard icon={CheckCircle2} tone="purple" label={t('Prices to review')} value={loading ? '…' : (data?.pendingPriceReviews || 0)} hint={t('Converted from UGX during the upgrade')} />
      </div>

      <div className="ys-grid-2" style={{ marginBottom: 20 }}>
        <Card title={t('Set the rate')} subtitle={t('For example the rate published by the Banque Centrale du Congo or your bank.')}>
          <form className="ys-form" onSubmit={save} noValidate style={{ display: 'grid', gap: 14 }}>
            {formError && <ErrorAlert message={formError} />}
            <div className="ys-field">
              <label className="ys-label" htmlFor="rate">{t('Congolese francs for 1 US dollar')}<span className="req">*</span></label>
              <div className="ys-input-group">
                <span className="ys-input-prefix">CDF</span>
                <input id="rate" className="ys-input has-prefix" type="number" min="1" step="0.0001" inputMode="decimal" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
              </div>
            </div>
            <div className="ys-field">
              <label className="ys-label" htmlFor="source">{t('Source (optional)')}</label>
              <input id="source" className="ys-input" maxLength={100} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder={t('e.g. BCC daily rate')} />
            </div>
            <div><button type="submit" className="ys-btn ys-btn-primary" disabled={busy === 'save'}>{busy === 'save' ? t('Saving…') : t('Save rate')}</button></div>
          </form>
        </Card>

        <Card title={t('Rate history')} subtitle={t('Most recent first')} bodyClassName={null}>
          {loading ? <SkeletonRows rows={4} /> : !(data?.history || []).length ? (
            <EmptyState icon={Coins} title={t('No rate recorded yet')} />
          ) : (
            <div className="ys-table-wrap">
              <table className="ys-table">
                <thead><tr><th>{t('Date')}</th><th className="num">{t('Rate')}</th><th>{t('Source')}</th></tr></thead>
                <tbody>
                  {data.history.map((row) => (
                    <tr key={row._id}><td>{when(row.fetchedAt)}</td><td className="num">{formatMoney(row.rate, 'CDF', { lang })}</td><td>{row.source}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card
        title={t('Prices converted from UGX')}
        subtitle={t('The upgrade converted old UGX prices to USD at a published rate. Check each price, edit it if needed, then mark it as reviewed.')}
        actions={conversions.length > 0 && (
          <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => markReviewed(conversions.map((c) => c.id))} disabled={busy === 'review'}>
            {t('Mark all on this page as reviewed')}
          </button>
        )}
        bodyClassName={null}
      >
        {loading ? <SkeletonRows rows={4} /> : !conversions.length ? (
          <EmptyState icon={CheckCircle2} title={t('Nothing to review')} message={t('Every converted price has been checked.')} />
        ) : (
          <div className="ys-table-wrap">
            <table className="ys-table responsive">
              <thead><tr><th>{t('Item')}</th><th>{t('Field')}</th><th className="num">{t('Old price')}</th><th className="num">{t('New price')}</th><th className="actions"><span className="ys-sr-only">{t('Actions')}</span></th></tr></thead>
              <tbody>
                {conversions.map((c) => (
                  <tr key={c.id}>
                    <td className="ys-td-main"><p className="ys-cell-title">{c.entityName || c.entityId}</p><p className="ys-cell-sub">{typeLabel[c.entityType] || c.entityType}</p></td>
                    <td data-label={t('Field')}>{c.field}</td>
                    <td data-label={t('Old price')} className="num">{formatMoney(c.fromAmount, c.fromCurrency, { lang })}</td>
                    <td data-label={t('New price')} className="num"><strong>{formatMoney(c.toAmount, c.toCurrency, { lang })}</strong></td>
                    <td className="actions"><button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={() => markReviewed([c.id])} disabled={busy === 'review'}>{t('Reviewed')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
