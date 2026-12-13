import { useEffect, useState } from 'react';
import { getPublicConfig } from '../services/locale.service';

/* Payment methods enabled by the active payment provider. */
export default function usePaymentMethods() {
  const [paymentOptions, setPaymentOptions] = useState({ methods: ['card'], loaded: false });
  useEffect(() => {
    let alive = true;
    getPublicConfig()
      .then((cfg) => {
        if (!alive) return;
        setPaymentOptions({
          methods: Array.isArray(cfg?.paymentMethods) && cfg.paymentMethods.length ? cfg.paymentMethods : ['card'],
          loaded: true,
        });
      })
      .catch(() => { if (alive) setPaymentOptions((current) => ({ ...current, loaded: true })); });
    return () => { alive = false; };
  }, []);
  return paymentOptions;
}
