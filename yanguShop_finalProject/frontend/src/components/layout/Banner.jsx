import React, { useEffect, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation';
import { AuthContext } from '../../context/AuthContext';
import bannerService from '../../services/banner.service';
import productService from '../../services/product.service';
import { formatMoney } from '../../utils/money';
import { categoryLabel } from '../../constants/catalog';
import './Banner.css';
import { Pencil } from 'lucide-react';

// Fallback images for when no banners are loaded
import heroCenterImg from '../../assets/maleBest.jpg';
import mainPic from '../../assets/banner1.jpeg';
import phoneCategoryImg from '../../assets/iphone15.jpg';
import laptopCategoryImg from '../../assets/mackbookAir.jpg';
import womenCategoryImg from '../../assets/female1.jpg';
import shoesCategoryImg from '../../assets/shoe2.jpg';

// Category structure with translation keys
const CATEGORY_STRUCTURE = [
  { value: 'all', translationKey: 'categories.all' },
  { value: 'Apartments', translationKey: 'categories.apartments' },
  { value: 'Phones', translationKey: 'categories.phones' },
  { value: 'Laptops', translationKey: 'categories.laptops' },
  { value: 'Women', translationKey: 'categories.womens' },
  { value: 'Shoes', translationKey: 'categories.shoes' },
  { value: 'Men', translationKey: 'categories.mens' },
  { value: 'Bags', translationKey: 'categories.bags' },
  { value: 'Baby', translationKey: 'categories.baby' },
  { value: 'Drinks', translationKey: 'categories.drinks' },
  { value: 'Electronics', translationKey: 'categories.electronics' },
  { value: 'SportFitness', translationKey: 'categories.sportFitness' },
  { value: 'Furniture', translationKey: 'categories.furniture' },
  { value: 'Agriculture', translationKey: 'categories.agriculture' },
];

const POPULAR_CATEGORY_IMAGES = {
  Phones: phoneCategoryImg,
  Laptops: laptopCategoryImg,
  Women: womenCategoryImg,
  Shoes: shoesCategoryImg,
};

export default function Banner({ onCategorySelect, products = [] }) {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const CATEGORIES = CATEGORY_STRUCTURE.map(cat => ({
    value: cat.value,
    label: t(cat.translationKey),
  }));
  const popularCategories = CATEGORIES
    .filter(category => ['Shoes', 'Phones', 'Laptops', 'Women'].includes(category.value))
    .map(category => ({ ...category, image: POPULAR_CATEGORY_IMAGES[category.value] }));
  const popularProducts = [...products]
    .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)))
    .slice(0, 2);

  const [revealed, setRevealed] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), 80);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => { loadBanners(); }, []);

  const loadBanners = async () => {
    try {
      const data = await bannerService.getBanners({ active: true });
      setBanners(data || []);
    } catch (err) {
      console.error('Failed to load banners:', err);
      setBanners([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryClick = (value) => {
    if (value === 'Apartments') { navigate('/apartments'); return; }
    setActiveCategory(value);
    if (onCategorySelect) onCategorySelect(value);
    setTimeout(() => {
      const el = document.querySelector('.products-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const getBannersByPosition = (position) =>
    banners.filter(b => b.position === position && b.isActive);

  const centerBanners = getBannersByPosition('center');
  const rightBanners  = getBannersByPosition('right');

  return (
    <section className="banner-section" aria-label={t('Featured products and categories')}>

      {/* ── CATEGORY RAIL ── */}
      <nav className="category-rail" aria-label={t('Shop by category')}>
        <div className="category-rail-inner">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              className={`cat-chip ${activeCategory === cat.value ? 'active' : ''}`}
              onClick={() => handleCategoryClick(cat.value)}
              aria-pressed={activeCategory === cat.value}
            >
              <span className="cat-chip-label">{t(cat.label)}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* ── HERO GRID ── */}
      <div className="hero-grid">

        {/* COLUMN 1 — Popular categories and product picks */}
        <div className={`hero-col explore-panel reveal ${revealed ? 'in' : ''}`}>
          <div className="explore-heading">
            <span className="explore-eyebrow">{t('DISCOVER')}</span>
            <h2>{t('Explore the marketplace')}</h2>
            <p>{t('Start with popular categories or browse featured finds.')}</p>
          </div>

          <div className="explore-section">
            <div className="explore-section-heading">
              <h3>{t('Popular categories')}</h3>
            </div>
            <div className="explore-category-list" aria-label={t('Popular categories')}>
              {popularCategories.map(category => (
                <button
                  key={category.value}
                  className="explore-category"
                  onClick={() => handleCategoryClick(category.value)}
                >
                  <span className={`explore-category-image explore-category-image--${category.value.toLowerCase()}`}>
                    <img src={category.image} alt="" loading="lazy" />
                  </span>
                  <span className="explore-category-name">
                    {t(category.label)}
                    <span aria-hidden="true">→</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="explore-section explore-picks-section">
            <div className="explore-section-heading">
              <h3>{t('Featured picks')}</h3>
              <span>{t('From our store')}</span>
            </div>
            <div className="explore-picks">
              {popularProducts.length > 0 ? popularProducts.map(product => (
                <button
                  key={product._id || product.id || product.name}
                  className="explore-product"
                  onClick={() => navigate(`/product/${product._id || product.id}`)}
                  aria-label={t('View {name}', { name: product.name })}
                >
                  <span className="explore-product-image">
                    {(product.image || product.imageUrl) && (
                      <img
                        src={productService.resolveImageUrl(product.image || product.imageUrl)}
                        alt=""
                        loading="lazy"
                      />
                    )}
                  </span>
                  <span className="explore-product-info">
                    <span className="explore-product-category">{t(categoryLabel(product.category))}</span>
                    <span className="explore-product-name">{product.name}</span>
                    <span className="explore-product-price">{formatMoney(product.price, product.currency)}</span>
                  </span>
                </button>
              )) : (
                <p className="explore-empty">{t('New picks are on their way. Explore a category to get started.')}</p>
              )}
            </div>
          </div>
        </div>

        {/* COLUMN 2 — Center tall card */}
        {centerBanners.length > 0 ? (
          <div
            className={`hero-col col-tall reveal ${revealed ? 'in' : ''}`}
            style={{ transitionDelay: '0.12s' }}
            onClick={() => navigate(centerBanners[0].buttonLink || '/shop')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && navigate(centerBanners[0].buttonLink || '/shop')}
            aria-label={centerBanners[0].title}
          >
            <div className="tall-card">
              <img
                src={bannerService.resolveImageUrl(centerBanners[0].image)}
                alt={centerBanners[0].title}
                loading="eager"
              />
              <div className="tall-card-overlay">
                <div className="tall-category-pill">{centerBanners[0].title}</div>
                {centerBanners[0].subtitle && <p className="tall-card-sub">{centerBanners[0].subtitle}</p>}
                <div className="tall-explore-btn">{t('Browse →')}</div>
              </div>
              {user?.role === 'admin' && (
                <button className="admin-tall-btn" onClick={(e) => { e.stopPropagation(); navigate('/admin/banners'); }}><Pencil size={14} aria-hidden="true" /> {t('Edit')}</button>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`hero-col col-tall reveal ${revealed ? 'in' : ''}`}
            style={{ transitionDelay: '0.12s' }}
            onClick={() => handleCategoryClick('Men')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && handleCategoryClick('Men')}
            aria-label={t('Shop Men\'s Fashion')}
          >
            <div className="tall-card">
              <img src={heroCenterImg} alt={t('banner.mensFashionLookbook')} loading="eager" />
              <div className="tall-card-overlay">
                <div className="tall-category-pill">{t("Men's collection")}</div>
                <div className="tall-card-tag">{t('banner.mensFashion')}</div>
                <p className="tall-card-sub">{t('banner.exploreCollection')}</p>
                <div className="tall-explore-btn">{t('Browse →')}</div>
              </div>
              {user?.role === 'admin' && (
                <button className="admin-tall-btn" onClick={(e) => { e.stopPropagation(); navigate('/admin/banners'); }}>{t('+ New')}</button>
              )}
            </div>
          </div>
        )}

        {/* COLUMN 3 — Right tall card */}
        {rightBanners.length > 0 ? (
          <div
            className={`hero-col col-tall reveal ${revealed ? 'in' : ''}`}
            style={{ transitionDelay: '0.22s' }}
            onClick={() => navigate(rightBanners[0].buttonLink || '/shop')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && navigate(rightBanners[0].buttonLink || '/shop')}
            aria-label={rightBanners[0].title}
          >
            <div className="tall-card">
              <img
                src={bannerService.resolveImageUrl(rightBanners[0].image)}
                alt={rightBanners[0].title}
                loading="eager"
              />
              <div className="tall-card-overlay">
                <div className="tall-category-pill">{rightBanners[0].title}</div>
                {rightBanners[0].subtitle && <p className="tall-card-sub">{rightBanners[0].subtitle}</p>}
                <div className="tall-explore-btn">{t('Browse →')}</div>
              </div>
              {user?.role === 'admin' && (
                <button className="admin-tall-btn" onClick={(e) => { e.stopPropagation(); navigate('/admin/banners'); }}><Pencil size={14} aria-hidden="true" /> {t('Edit')}</button>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`hero-col col-tall reveal ${revealed ? 'in' : ''}`}
            style={{ transitionDelay: '0.22s' }}
            onClick={() => handleCategoryClick('Women')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && handleCategoryClick('Women')}
            aria-label={t('Shop Women\'s Fashion')}
          >
            <div className="tall-card">
              <img src={mainPic} alt={t('banner.womensFashionLookbook')} loading="eager" />
              <div className="tall-card-overlay">
                <div className="tall-category-pill">{t('◇ Women\'s collection')}</div>
                <div className="tall-card-tag">{t('banner.womensFashion')}</div>
                <p className="tall-card-sub">{t('banner.discoverNewLooks')}</p>
                <div className="tall-explore-btn">{t('Browse →')}</div>
              </div>
              {user?.role === 'admin' && (
                <button className="admin-tall-btn" onClick={(e) => { e.stopPropagation(); navigate('/admin/banners'); }}>{t('+ New')}</button>
              )}
            </div>
          </div>
        )}

      </div>
    </section>
  );
}
