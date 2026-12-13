import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { getProduct } from '../services/product.service';
import { normalizeCurrency, roundMoney, sumByCurrency } from '../utils/money';

export const CartContext = createContext();

/*
 * Cart items keep the currency of their product (CDF or USD). Totals are kept per currency
 * (`totals`), never added together; conversion to one currency happens only at checkout, with the
 * exchange rate shown to the customer.
 * v1 carts (prices in UGX) are migrated: quantities are kept and prices are re-read from the API.
 */
const STORAGE_KEY = 'yangushop.cart.v2';
const LEGACY_KEY = 'yangushop.cart.v1';
const MAX_QTY = 99;

/* Keep only what the cart needs, so stored entries stay small and consistent. */
function toCartItem(product, qty) {
  const id = product._id ?? product.id ?? product.productId;
  if (id == null) return null;
  const stock = Number(product.stockCount ?? product.stock);
  return {
    _id: String(id),
    name: product.name || 'Product',
    price: Math.max(0, Number(product.price) || 0),
    currency: product.currency ? normalizeCurrency(product.currency) : null,
    image: product.image || (Array.isArray(product.images) ? product.images[0] : null) || null,
    category: product.category || null,
    stock: Number.isFinite(stock) && stock > 0 ? stock : null,
    qty,
  };
}

function clampQty(qty, stock) {
  const limit = stock ? Math.min(stock, MAX_QTY) : MAX_QTY;
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, limit);
}

/* Reads the saved cart and repairs anything malformed (bad quantities, duplicates). */
function loadCart() {
  try {
    let stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      // One-time migration from the UGX cart: prices are dropped and refreshed from the server.
      const legacy = JSON.parse(window.localStorage.getItem(LEGACY_KEY) || '[]');
      stored = JSON.stringify(Array.isArray(legacy) ? legacy.map(({ currency, ...rest }) => ({ ...rest, currency: null })) : []);
      window.localStorage.removeItem(LEGACY_KEY);
    }
    const raw = JSON.parse(stored || '[]');
    if (!Array.isArray(raw)) return [];
    const byId = new Map();
    raw.forEach((entry) => {
      const item = entry && toCartItem(entry, 1);
      if (!item) return;
      const previous = byId.get(item._id);
      const qty = clampQty((previous?.qty || 0) + (Number(entry.qty) || 1), item.stock);
      byId.set(item._id, { ...item, qty });
    });
    return [...byId.values()];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);

  // Persist on every change so the cart survives navigation and page refreshes.
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* storage full or disabled */ }
  }, [items]);

  // Items without a known currency (migrated carts) get their current price and currency from the API.
  useEffect(() => {
    const stale = items.filter((item) => !item.currency);
    if (!stale.length) return;
    let alive = true;
    Promise.all(stale.map((item) => getProduct(item._id).then((p) => ({ id: item._id, p })).catch(() => ({ id: item._id, p: null }))))
      .then((results) => {
        if (!alive) return;
        setItems((current) => current
          .map((item) => {
            const hit = results.find((r) => r.id === item._id);
            if (!hit) return item;
            if (!hit.p) return null; // product no longer exists
            return { ...item, ...toCartItem(hit.p, item.qty), qty: item.qty };
          })
          .filter(Boolean));
      });
    return () => { alive = false; };
  }, [items]);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (event) => { if (event.key === STORAGE_KEY) setItems(loadCart()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((product) => {
    const requested = Number(product?.qty);
    const quantityToAdd = Number.isFinite(requested) && requested >= 1 ? Math.floor(requested) : 1;
    setItems((current) => {
      const fresh = toCartItem(product || {}, quantityToAdd);
      if (!fresh) return current;
      const existing = current.find((item) => item._id === fresh._id);
      if (existing) {
        return current.map((item) => (item._id === fresh._id
          ? { ...item, ...fresh, qty: clampQty(item.qty + quantityToAdd, fresh.stock ?? item.stock) }
          : item));
      }
      return [...current, { ...fresh, qty: clampQty(quantityToAdd, fresh.stock) }];
    });
  }, []);

  const remove = useCallback((productId) => {
    setItems((current) => current.filter((item) => item._id !== String(productId)));
  }, []);

  const updateQty = useCallback((productId, qty) => {
    setItems((current) => current.map((item) => (item._id === String(productId)
      ? { ...item, qty: clampQty(qty, item.stock) }
      : item)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => {
    const priced = items.filter((item) => item.currency);
    const totals = sumByCurrency(priced.map((item) => ({ amount: roundMoney(item.price * item.qty, item.currency), currency: item.currency })));
    const currencies = Object.keys(totals);
    const count = items.reduce((sum, item) => sum + item.qty, 0);
    return {
      items, add, remove, updateQty, clear, count, maxQty: MAX_QTY,
      totals, // { USD: 25, CDF: 58000 }
      currencies,
      mixedCurrencies: currencies.length > 1,
      pricing: priced.length !== items.length, // some prices are still being refreshed
    };
  }, [items, add, remove, updateQty, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
