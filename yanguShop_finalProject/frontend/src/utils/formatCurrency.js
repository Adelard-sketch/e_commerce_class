import { formatMoney } from './money';

/* Compatibility wrapper: older components call formatCurrency(amount, currency).
 * Always pass the currency the amount is in; new code should use utils/money.js directly. */
export function formatCurrency(amount, currency = 'USD') {
  return formatMoney(amount, currency);
}

export default formatCurrency;
