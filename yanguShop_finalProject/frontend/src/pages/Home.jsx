/*
This page introduces the storefront and featured content.
AI contribution: 21%; Personal effort: 79%.
AI helped me arrange featured products and welcome content.
A clear first screen gives visitors a reason to keep browsing.
*/

import React, { useEffect, useState, useContext } from 'react';

import { useTranslation } from '../hooks/useTranslation';
import './Home.css';
import Banner from '../components/layout/Banner';
import CategoryShowcase from '../components/layout/CategoryShowcase';
import DealsCarousel from '../components/layout/DealsCarousel';

import ProductCard from '../components/common/ProductCard';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import productService from '../services/product.service';

/* ─────────────────────────────────────────────
   Main Home Component
───────────────────────────────────────────── */
export default function Home() {
  const { t } = useTranslation();
  const [products, setProducts] = useState([]); // Start empty, load from API
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loadError, setLoadError] = useState('');

  const { add: addToCart } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let isMounted = true;
    async function loadProducts() {
      try {
        setIsLoading(true);
        setLoadError('');
        // Pass category to API if not 'all'
        const params = { limit: 24 }; // First page only; the full catalogue lives on /shop
        
        if (selectedCategory !== 'all' && selectedCategory) {
          params.category = selectedCategory;
        }
        
        const result = await productService.listProducts(params);
        let fetched = Array.isArray(result) ? result : result?.data || [];
        
        // Client-side fallback filtering in case API doesn't filter properly
        if (selectedCategory !== 'all' && selectedCategory && fetched.length > 0) {
          const categoryLower = selectedCategory.toLowerCase();
          fetched = fetched.filter(product => {
            const prodCatLower = (product.category || '').toLowerCase();
            return prodCatLower === categoryLower;
          });
        }
        
        if (isMounted && Array.isArray(fetched)) {
          setProducts(fetched);
        }
      } catch (err) {
        if (isMounted) {
          setProducts([]);
          setLoadError(t('We could not load products right now. Please refresh the page or try again shortly.'));
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadProducts();
    return () => { isMounted = false; };
  }, [selectedCategory]);

  useEffect(() => {
    if (selectedCategory !== 'all') {
      setTimeout(() => {
        document.querySelector('.products-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [selectedCategory]);

  // Products are already filtered by server, no need for client-side filtering
  const filteredProducts = products;

  const getCategoryLabel = () => {
    if (selectedCategory === 'all') return t('home.featuredProducts');
    return t('shopping.products');
  };

  return (
    <div className="home">
      <Banner onCategorySelect={setSelectedCategory} products={products} />
      <DealsCarousel products={products.filter(p => p.isFeatured === true).slice(0, 8)} />

      {/* ── All Products (Full Width) ── */}
      <section className="products-section">
        <div className="container">
          <main className="catalog-content">
            <header className="catalog-header">
              <div className="header-top">
                <h2>{getCategoryLabel()}</h2>
                {selectedCategory !== 'all' && (
                  <button className="clear-filter" onClick={() => setSelectedCategory('all')}>
                    {t('Clear Filter')}
                  </button>
                )}
              </div>
            </header>

            {isLoading ? (
              <div className="store-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="ys-skeleton" style={{ height: 320, borderRadius: 14 }} />)}</div>
            ) : loadError ? (
              <div className="ys-alert ys-alert-error" role="alert">{loadError}</div>
            ) : filteredProducts.length === 0 ? (
              <div className="no-products"><p>{t('No products found in this category')}</p></div>
            ) : (
              <>
                <div className="store-grid">
                  {filteredProducts.map(product => (
                    <ProductCard key={product._id || product.id} product={product} onAdd={addToCart} />
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28 }}>
                  <Link to={selectedCategory !== 'all' ? `/shop?category=${encodeURIComponent(selectedCategory)}` : '/shop'} className="ys-btn ys-btn-primary ys-btn-lg">{t('View all products')}</Link>
                </div>
              </>
            )}
          </main>
        </div>
      </section>
    </div>
  );
}
