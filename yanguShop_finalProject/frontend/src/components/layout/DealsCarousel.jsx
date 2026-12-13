import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ProductCard from '../common/ProductCard';
import { CartContext } from '../../context/CartContext';
import dealService from '../../services/deal.service';
import productService from '../../services/product.service';
import './DealsCarousel.css';
import { useTranslation } from '../../hooks/useTranslation';
import { Zap } from 'lucide-react';

export default function DealsCarousel({ products = [] }) {
  const { t } = useTranslation();
  const [dealProducts, setDealProducts] = useState([]);
  const { add: addToCart } = useContext(CartContext);
  const trackRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadDeals();
  }, []);

  // Auto-scroll animation
  useEffect(() => {
    const track = trackRef.current;
    const productsToShow = dealProducts.length > 0 ? dealProducts : products;
    if (!track || productsToShow.length === 0) return;

    let scrollPosition = 0;
    const scrollSpeed = 1; // pixels per interval
    const scrollInterval = setInterval(() => {
      scrollPosition += scrollSpeed;
      
      // Reset to beginning when reaching the end
      if (scrollPosition >= track.scrollWidth - track.clientWidth) {
        scrollPosition = 0;
      }
      
      track.scrollLeft = scrollPosition;
    }, 30);

    // Pause animation on hover
    const handleMouseEnter = () => clearInterval(scrollInterval);
    const handleMouseLeave = () => {
      clearInterval(scrollInterval);
      // Resume animation after hover
      let newScrollPosition = track.scrollLeft;
      const resumeInterval = setInterval(() => {
        newScrollPosition += scrollSpeed;
        
        if (newScrollPosition >= track.scrollWidth - track.clientWidth) {
          newScrollPosition = 0;
        }
        
        track.scrollLeft = newScrollPosition;
      }, 30);
      
      return () => clearInterval(resumeInterval);
    };

    track.addEventListener('mouseenter', handleMouseEnter);
    track.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      clearInterval(scrollInterval);
      track.removeEventListener('mouseenter', handleMouseEnter);
      track.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [dealProducts.length, products.length]);

  const loadDeals = async () => {
    try {
      // Always load featured products for the carousel
      const featuredProducts = await productService.getFeaturedProducts(8);
      
      // Also check for active deals
      const data = await dealService.getDeals({ active: true });
      const activeDeals = (data || []).filter(deal => {
        const now = new Date();
        const start = new Date(deal.startDate);
        const end = new Date(deal.endDate);
        return deal.isActive && now >= start && now <= end;
      });
      
      // If there are active deals, show them. Otherwise show featured products
      if (activeDeals.length > 0) {
        const dealProductsData = activeDeals.map(deal => ({
          ...deal.product,
          originalPrice: deal.originalPrice,
          price: deal.dealPrice,
          dealDiscount: deal.discountPercentage,
          dealId: deal._id,
          dealEndDate: deal.endDate
        }));
        setDealProducts(dealProductsData);
      } else {
        // Show featured products when no deals
        setDealProducts(featuredProducts);
      }
    } catch (err) {
      console.error('Failed to load deals or featured products:', err);
      setDealProducts([]);
    }
  };

  // Use deal products if available, otherwise fallback to regular products
  const productsToShow = dealProducts.length > 0 ? dealProducts : products.slice(0, 8);

  if (!productsToShow || productsToShow.length === 0) return null;

  return (
    <section className="deals-root">
      <div className="container">
        <div className="deals-track" ref={trackRef}>
          {productsToShow.map(p => {
            // For deal products, use the deal discount, otherwise calculate from product
            const discount = p.dealDiscount || (p.originalPrice && p.originalPrice > p.price
              ? Math.round((1 - p.price / p.originalPrice) * 100)
              : 0);

            return (
              <div key={p._id || p.id} className="deals-item">
                {discount > 0 && (
                  <span className="deal-badge">
                    -{discount}%
                    {p.dealId && <Zap className="flash-indicator" size={13} aria-hidden="true" />}
                  </span>
                )}
                <ProductCard 
                  product={p} 
                  onAdd={addToCart}
                  showDealBadge={!!p.dealId}
                />
              </div>
            );
          })}
        </div>

        <p className="deals-hint">
          {dealProducts.length > 0 
            ? t('Scroll to see more flash deals')
            : t('Scroll to see more products')
          }
        </p>
      </div>
    </section>
  );
}
