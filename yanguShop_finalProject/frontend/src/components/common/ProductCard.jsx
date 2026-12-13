import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation';
import './ProductCard.css';
import { CartContext } from '../../context/CartContext';
import { resolveImageUrl } from '../../services/product.service';
import Price from './Price';
import Availability from './Availability';
import { formatMoney } from '../../utils/money';
import { useToast } from '../../context/ToastContext';
import defaultImg from '../../assets/yanguShopLogo.png';

export default React.memo(function ProductCard({ product, onAdd }) {
  const { t } = useTranslation();
  const [showQuickView, setShowQuickView] = useState(false);
  const [qvIndex, setQvIndex] = useState(0);

  const image = resolveImageUrl(product.image || product.imageUrl);
  const { add: addToCart } = useContext(CartContext);
  const { notify } = useToast();
  const productId = product._id ?? product.id;

  const inStock = product.inStock ?? (
    product.stock != null
      ? Number(product.stock) > 0
      : product.stockCount != null
        ? Number(product.stockCount) > 0
        : true
  );

  const discount =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round((1 - product.price / product.originalPrice) * 100)
      : null;

  const reviewsCount = Array.isArray(product.reviews)
    ? product.reviews.length
    : (product.reviewsCount ?? product.reviews ?? 0);

  // Guests can fill a cart too: it is saved in the browser and sign-in is only asked at checkout.
  const handleAdd = (e) => {
    e && e.stopPropagation();
    if (!inStock) return;
    (onAdd || addToCart)(product);
    notify(t('{name} added to your cart.', { name: product.name }), 'success', 2500);
  };

  const openQuickView = (e) => { e && e.stopPropagation(); setShowQuickView(true); };
  const closeQuickView = () => setShowQuickView(false);

  useEffect(() => {
    setQvIndex(0);
  }, [product._id, product.id]);

  useEffect(() => {
    if (!showQuickView) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setShowQuickView(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showQuickView]);

  return (
    <>
      {/* ── CARD ── */}
      <div className="pc-card">
        {/* Hero image — full bleed, no padding */}
        <button className="pc-image-wrap" onClick={openQuickView} type="button" aria-label={t('View details for {name}', { name: product.name })}>
          <img
            src={image || defaultImg}
            alt={product.name}
            className={`pc-image${image ? '' : ' pc-image--placeholder'}`}
            width="400"
            height="400"
            loading="lazy"
            decoding="async"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = defaultImg; e.currentTarget.classList.add('pc-image--placeholder'); }}
          />
          {discount !== null && (
            <span className="pc-badge">-{discount}%</span>
          )}
        </button>

        {/* Card body */}
        <div className="pc-body">
          <Link to={`/product/${productId}`} className="pc-name-link">
            <h3 className="pc-name">{product.name}</h3>
          </Link>

          {/* Price row */}
          <div className="pc-price-row">
            <Price amount={product.price} currency={product.currency} className="pc-price" />
            {product.originalPrice > product.price && (
              <span className="pc-old-price">{formatMoney(product.originalPrice, product.currency)}</span>
            )}
          </div>
          <Availability product={product} compact />

          {/* Rating */}
          <div className="pc-rating">
            <span className="pc-star">★</span>
            <span className="pc-rating-val">{product.rating ?? 0}</span>
            <span className="pc-rating-count">({reviewsCount})</span>
          </div>

          {/* Actions */}
          <div className="pc-actions">
            <button
              className="pc-btn-add"
              onClick={handleAdd}
              disabled={!inStock}
              aria-label={t('shopping.buy')}
            >
              <CartIcon />
              {inStock ? t('shopping.addToCart') : t('shopping.notifyMe')}
            </button>
            <button className="pc-btn-view" onClick={openQuickView}>
              {t('shopping.details')}
            </button>
          </div>
        </div>
      </div>

      {/* ── QUICK VIEW MODAL ── */}
      {showQuickView && (
        <div className="qv-overlay" onClick={closeQuickView}>
          <div className="qv-modal" onClick={(e) => e.stopPropagation()}>
            <button className="qv-close" onClick={closeQuickView}>✕</button>
            <div className="qv-body">
              {/* Image panel */}
              <div className="qv-img-panel">
                {(() => {
                  const imgs = Array.isArray(product.images) && product.images.length > 0
                    ? product.images : [product.image || product.imageUrl];
                  const mainSrc = resolveImageUrl(imgs[qvIndex]) || defaultImg;
                  return (
                    <>
                      <img
                        src={mainSrc}
                        alt={product.name}
                        className="qv-main-img"
                        decoding="async"
                        onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = defaultImg; }}
                      />
                      {imgs.length > 1 && (
                        <div className="qv-thumbs">
                          {imgs.map((it, i) => (
                            <img
                              key={i}
                              src={resolveImageUrl(it) || defaultImg}
                              alt={`${product.name}-${i}`}
                              className={`qv-thumb${i === qvIndex ? ' qv-thumb--active' : ''}`}
                              loading="lazy"
                              decoding="async"
                              onClick={() => setQvIndex(i)}
                              onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = defaultImg; }}
                            />
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Info panel */}
              <div className="qv-info">
                <h2 className="qv-title">{product.name}</h2>

                <div className="qv-price-row">
                  <Price amount={product.price} currency={product.currency} className="pc-price" />
                  {product.originalPrice > product.price && (
                    <span className="pc-old-price">{formatMoney(product.originalPrice, product.currency)}</span>
                  )}
                  {discount !== null && (
                    <span className="pc-badge qv-badge-inline">-{discount}%</span>
                  )}
                </div>

                {product.rating != null && (
                  <div className="pc-rating">
                    <span className="pc-star">★</span>
                    <span className="pc-rating-val">{product.rating}</span>
                  </div>
                )}

                <Availability product={product} />
                {product.bedrooms != null && (
                  <div className="qv-meta">{t('{bedrooms} bd · {bathrooms} ba', { bedrooms: product.bedrooms, bathrooms: product.bathrooms })}{product.areaSqm ? ` · ${product.areaSqm} m²` : ''}</div>
                )}
                {product.description && <p className="qv-desc">{product.description}</p>}

                <div className="pc-actions qv-actions-row">
                  <button
                    className="pc-btn-add"
                    onClick={(e) => { handleAdd(e); closeQuickView(); }}
                    disabled={!inStock}
                  >
                    <CartIcon />
                    {inStock ? t('shopping.addToCart') : t('shopping.notifyMe')}
                  </button>
                  <Link to={`/product/${productId}`} className="pc-btn-view" onClick={closeQuickView}>
                    {t('shopping.viewDetails')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

function CartIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  );
}
