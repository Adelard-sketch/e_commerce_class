/*
This page shows product details and purchase options.
AI contribution: 76%; Personal effort: 24%.
AI suggestions helped me link product details with cart actions.
Clear price and stock details help shoppers decide with confidence.
*/

import React, { useEffect, useState, useContext } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from '../hooks/useTranslation';
import productService from '../services/product.service';
import { formatMoney } from '../utils/money';
import Price from '../components/common/Price';
import Availability from '../components/common/Availability';
import { usePreferences } from '../context/PreferencesContext';
import { CartContext } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, PageLoader } from '../components/ui';
import './Product.css';

export default function Product() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const { add } = useContext(CartContext);
  const { notify } = useToast();

  useEffect(() => {
    let mounted = true;
    
    // Try to fetch from API first
    productService.getProduct(id)
      .then(p => { 
        if (mounted) { 
          setProduct(p); 
          setActiveImage(0); 
        } 
      })
      .catch(() => {
        if (mounted) setProduct(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    
    return () => { mounted = false };
  }, [id]);

  if (loading) return <PageLoader label={t('Loading product…')} />;
  if (!product) {
    return (
      <div className="ys-container" style={{ padding: '48px 16px' }}>
        <div className="ys-card">
          <EmptyState title={t('Product not found')} message={t('This product is no longer available. It may have been removed or is temporarily unavailable.')} action={<Link to="/shop" className="ys-btn ys-btn-primary">{t('Back to the shop')}</Link>} />
        </div>
      </div>
    );
  }

  const images = product.images?.length
    ? product.images.map(img => productService.resolveImageUrl(img))
    : product.image
      ? [productService.resolveImageUrl(product.image)]
      : [];

  const shop = product.shop || {};

  const discount = product.originalPrice && product.price
    ? Math.round(100 - (product.price / product.originalPrice) * 100)
    : null;

  const avgRating = product.reviews?.length
    ? (product.reviews.reduce((sum, review) => sum + review.rating, 0) / product.reviews.length).toFixed(1)
    : product.rating ?? null;

  const reviewCount = product.reviews?.length ?? product.reviewCount ?? 0;

  const stock = Number(product.stockCount ?? product.stock ?? 0);
  const soldOut = stock <= 0;
  const addToCart = () => { add({ ...product, qty }); notify(t('{name} added to your cart.', { name: product.name }), 'success', 2500); };
  const buyNow = () => {
    add({ ...product, qty });
    navigate('/checkout');
  };

  return (
    <div className="product-page">
      {/* ── MAIN CARD ── */}
      <div className="product-card">

        {/* Hero image */}
        <div className="product-card__image-wrap">
          {images.length > 0 ? (
            <img
              src={images[activeImage]}
              alt={product.name}
              className="product-card__hero-img"
            />
          ) : (
            <div className="product-card__no-image">{t('No image')}</div>
          )}
        </div>

        {/* Body */}
        <div className="product-card__body">
          <h2 className="product-card__name">{product.name}</h2>

          {/* Pricing row */}
          <div className="product-card__pricing">
            <Price amount={product.price} currency={product.currency} className="product-card__price" />
            {product.originalPrice > product.price && (
              <span className="product-card__original">{formatMoney(product.originalPrice, product.currency)}</span>
            )}
            {discount !== null && (
              <span className="product-card__badge">-{discount}%</span>
            )}
          </div>

          <Availability product={product} />

          {/* Rating */}
          {Number(avgRating) > 0 && (
            <div className="product-card__rating">
              <span className="product-card__star">★</span>
              <span className="product-card__rating-value">{avgRating}</span>
              <span className="product-card__rating-count">({reviewCount})</span>
            </div>
          )}

          {/* Quantity */}
          <div className="product-card__qty-row">
            <label className="product-card__qty-label">{t('Qty')}</label>
            <div className="product-card__qty-control">
              <button className="qty-btn" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label={t('Decrease quantity')} disabled={qty <= 1}>−</button>
              <span className="qty-value" aria-live="polite">{qty}</span>
              <button className="qty-btn" onClick={() => setQty(q => Math.min(stock > 0 ? stock : 1, q + 1))} aria-label={t('Increase quantity')} disabled={qty >= stock}>+</button>
            </div>
          </div>

          {/* CTA buttons */}
          <div className="product-card__actions">
            <button className="btn-add-cart" onClick={addToCart} disabled={soldOut}>
              <CartIcon />
              {t('shopping.addToCart')}
            </button>
            <button className="btn-quick-view" onClick={buyNow} disabled={soldOut}>
              {t('product.buyNow')}
            </button>
          </div>
        </div>
      </div>

      {/* ── DETAIL SECTION ── */}
      <div className="product-detail">

        {/* Thumbnail strip */}
        {images.length > 1 && (
          <div className="product-detail__thumbs">
            {images.map((src, i) => (
              <button
                key={i}
                className={`thumb-btn${activeImage === i ? ' thumb-btn--active' : ''}`}
                onClick={() => setActiveImage(i)}
              >
                <img src={src} alt={`${product.name} ${i + 1}`} />
              </button>
            ))}
          </div>
        )}

        {/* Shop */}
        {shop.name && (
          <div className="product-detail__shop">
            <span className="detail-label">{t('Shop')}</span>
            <span className="detail-shop-link">{shop.name}</span>
          </div>
        )}

        {/* Short description */}
        {product.shortDescription && (
          <p className="product-detail__short-desc">{product.shortDescription}</p>
        )}

        {/* Full description */}
        {product.description && (
          <section className="product-detail__section">
            <h3 className="product-detail__heading">{t('Description')}</h3>
            <p className="product-detail__desc">{product.description}</p>
          </section>
        )}

        {/* Reviews */}
        {product.reviews?.length > 0 && (
          <section className="product-detail__section">
            <h3 className="product-detail__heading">{t('Reviews')}</h3>
            <ul className="product-detail__reviews">
              {product.reviews.map((r, i) => (
                <li key={i} className="review-item">
                  <div className="review-item__header">
                    <strong className="review-item__user">{r.userName || r.user || t('User')}</strong>
                    <span className="review-item__stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                  </div>
                  <p className="review-item__comment">{r.comment}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function CartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  );
}
