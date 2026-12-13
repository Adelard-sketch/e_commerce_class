import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { t as translate } from '../i18n/config';

const ToastContext = createContext({ notify: () => {} });

const ICONS = { success: CheckCircle2, error: AlertCircle, warning: AlertCircle, info: Info };

/* Lightweight app-wide notifications: const { notify } = useToast(); notify('Saved', 'success'). */
export function ToastProvider({ children }) {
  const { t } = useTranslation();
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const notify = useCallback((message, type = 'success', timeout = 4000) => {
    counter.current += 1;
    const id = counter.current;
    setToasts((list) => [...list.slice(-3), { id, message, type }]);
    if (timeout) setTimeout(() => dismiss(id), timeout);
    return id;
  }, [dismiss]);

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="ys-toasts" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => {
          const Icon = ICONS[toast.type] || Info;
          return (
            <div key={toast.id} className={`ys-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
              <Icon size={18} aria-hidden="true" />
              <p>{toast.message}</p>
              <button type="button" className="ys-icon-btn" style={{ width: 24, height: 24 }} onClick={() => dismiss(toast.id)} aria-label={t('Dismiss')}>
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* Extracts a readable message from an axios/fetch error, including Laravel validation errors. */
export function errorMessage(error, fallback = translate('Something went wrong. Please try again.')) {
  const data = error?.response?.data;
  if (data?.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors).flat()[0];
    if (first) return first;
  }
  if (error && !error.response && (error.code === 'ERR_NETWORK' || error.message === 'Network Error')) return translate('No connection to the server. Check your internet connection and try again.');
  return data?.message || error?.message || fallback;
}
