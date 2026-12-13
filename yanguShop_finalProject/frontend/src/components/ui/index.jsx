import React, { useEffect, useRef } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, X } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';

/* Shared building blocks for every dashboard and page. Styles live in styles/components.css. */

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="ys-page-header">
      <div>
        <h1 className="ys-page-title">{title}</h1>
        {subtitle && <p className="ys-page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="ys-page-actions">{actions}</div>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className="ys-card ys-stat">
      {Icon && (
        <span className={`ys-stat-icon ${tone || ''}`} aria-hidden="true">
          <Icon size={20} />
        </span>
      )}
      <div style={{ minWidth: 0 }}>
        <p className="ys-stat-label">{label}</p>
        <p className="ys-stat-value">{value}</p>
        {hint && <p className="ys-stat-hint">{hint}</p>}
      </div>
    </div>
  );
}

export function Card({ title, subtitle, actions, children, bodyClassName = 'ys-card-body', className = '', ...rest }) {
  return (
    <section className={`ys-card ${className}`} {...rest}>
      {(title || actions) && (
        <div className="ys-card-header">
          <div>
            {title && <h2 className="ys-card-title">{title}</h2>}
            {subtitle && <p className="ys-card-sub">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {bodyClassName === null ? children : <div className={bodyClassName}>{children}</div>}
    </section>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="ys-empty">
      <span className="ys-empty-icon" aria-hidden="true"><Icon size={26} /></span>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}

export function ErrorAlert({ message, onRetry }) {
  const { t } = useTranslation();
  if (!message) return null;
  return (
    <div className="ys-alert ys-alert-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{message}</span>
      {onRetry && <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" onClick={onRetry}>{t('Try again')}</button>}
    </div>
  );
}

export function PageLoader({ label }) {
  const { t } = useTranslation();
  return (
    <div className="ys-page-loader" role="status" aria-live="polite">
      <div className="ys-spinner" aria-hidden="true" />
      <span>{label || t('Loading…')}</span>
    </div>
  );
}

export function SkeletonRows({ rows = 5, height = 44 }) {
  return (
    <div style={{ padding: 16, display: 'grid', gap: 10 }} aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="ys-skeleton" style={{ height }} />)}
    </div>
  );
}

const STATUS_TONES = {
  active: 'success', paid: 'success', delivered: 'success', approved: 'success', completed: 'success', successful: 'success', in_stock: 'success', contacted: 'info',
  pending: 'warning', processing: 'info', confirmed: 'info', shipped: 'purple', low_stock: 'warning', new: 'warning', soon: 'warning',
  inactive: 'neutral', closed: 'neutral', draft: 'neutral', unavailable: 'neutral',
  cancelled: 'danger', failed: 'danger', rejected: 'danger', refunded: 'danger', out_of_stock: 'danger',
  rented: 'purple', featured: 'purple', now: 'success',
};

/* Status words shown in badges (translated through the English phrase dictionaries). */
const STATUS_LABELS = {
  active: 'Active', paid: 'Paid', delivered: 'Delivered', approved: 'Approved', completed: 'Completed', successful: 'Successful',
  in_stock: 'In stock', contacted: 'Contacted', pending: 'Pending', processing: 'Processing', confirmed: 'Confirmed', shipped: 'Shipped',
  low_stock: 'Low stock', new: 'New', soon: 'Available soon', inactive: 'Inactive', closed: 'Closed', draft: 'Draft', unavailable: 'Unavailable',
  cancelled: 'Cancelled', failed: 'Failed', rejected: 'Rejected', refunded: 'Refunded', out_of_stock: 'Out of stock', rented: 'Rented',
  featured: 'Featured', now: 'Available now', open: 'Open', resolved: 'Resolved', unpaid: 'Unpaid',
};

export function StatusBadge({ status, label }) {
  const { t } = useTranslation();
  const key = String(status || '').toLowerCase();
  const tone = STATUS_TONES[key] || 'neutral';
  const cls = tone === 'neutral' ? 'ys-badge' : `ys-badge ys-badge-${tone}`;
  return <span className={cls}>{label || (STATUS_LABELS[key] ? t(STATUS_LABELS[key]) : String(status || '—').replace(/_/g, ' '))}</span>;
}

export function Pagination({ page = 1, pages = 1, total = 0, limit = 20, onChange }) {
  const { t } = useTranslation();
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <div className="ys-pagination">
      <span>{t('Showing {from}–{to} of {total}', { from: from, to: to, total: total })}</span>
      {pages > 1 && (
        <div className="ys-pagination-controls">
          <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
            <ChevronLeft size={16} /> {t('Previous')}
          </button>
          <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
            {t('Next')} <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer, size }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  // Kept in a ref so an inline onClose does not re-run the effect (and steal focus) on every render.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current?.(); };
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement;
    const first = ref.current?.querySelector('input, select, textarea, button:not(.ys-modal-close)');
    first?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="ys-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`ys-modal ${size || ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="ys-modal-header">
          <h2 className="ys-modal-title">{title}</h2>
          <button type="button" className="ys-icon-btn ys-modal-close" onClick={onClose} aria-label={t('Close')}>
            <X size={18} />
          </button>
        </div>
        <div className="ys-modal-body">{children}</div>
        {footer && <div className="ys-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel, tone = 'danger', busy, onConfirm, onCancel }) {
  const { t } = useTranslation();
  return (
    <Modal
      open={open}
      title={title || t('Are you sure?')}
      onClose={busy ? undefined : onCancel}
      footer={(
        <>
          <button type="button" className="ys-btn ys-btn-secondary" onClick={onCancel} disabled={busy}>{t('Cancel')}</button>
          <button type="button" className={`ys-btn ${tone === 'danger' ? 'ys-btn-danger' : 'ys-btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? t('Working…') : confirmLabel || t('Delete')}
          </button>
        </>
      )}
    >
      <p className="ys-confirm-text">{message}</p>
    </Modal>
  );
}

export function SearchInput({ value, onChange, placeholder: givenPlaceholder, icon: Icon, label }) {
  const { t } = useTranslation();
  const placeholder = givenPlaceholder || t('Search…');
  return (
    <label className="ys-input-group">
      <span className="ys-sr-only">{label || placeholder}</span>
      {Icon && <Icon size={16} aria-hidden="true" />}
      <input className="ys-input" type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
