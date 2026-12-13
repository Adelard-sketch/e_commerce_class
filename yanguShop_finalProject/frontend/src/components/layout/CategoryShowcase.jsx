import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "../../hooks/useTranslation";
import categoryShowcaseService from "../../services/categoryShowcase.service";
import "./CategoryShowcase.css";

import houseRentImage from "../../assets/appartment0.jpg";
import laptopsImage from "../../assets/applemacbook.jpg";
import shoesImage from "../../assets/shoe2.jpg";
import menImage from "../../assets/menCollection.jpg";
import womenImage from "../../assets/womenShoe.jpg";
import phonesImage from "../../assets/iphone14.jpg";
import drinksImage from "../../assets/watch1.jpg";
import agricImage from "../../assets/menCollection.jpg";

const FALLBACK_CATEGORY_BASE = [
  {
    id: "all",
    image: null,
    category: "All",
  },
  {
    id: "shoes",
    image: shoesImage,
    category: "Shoes",
  },
  {
    id: "electronics",
    image: null,
    category: "Electronics",
  },
  {
    id: "phones",
    image: phonesImage,
    category: "Phones",
  },
  {
    id: "laptops",
    image: laptopsImage,
    category: "Laptops",
  },
  {
    id: "apartments",
    image: houseRentImage,
    category: "Apartments",
  },
  {
    id: "drinks",
    image: drinksImage,
    category: "Drinks",
  },
  {
    id: "sport",
    image: null,
    category: "SportFitness",
  },
  {
    id: "furniture",
    image: null,
    category: "Furniture",
  },
];

const HIDDEN_CATEGORIES = new Set(["home", "homegarden", "accessories"]);
const isHiddenCategory = (category) =>
  [category.id, category.category, category.filter, category.title]
    .filter(Boolean)
    .some((value) => HIDDEN_CATEGORIES.has(String(value).toLowerCase().replace(/[^a-z]/g, "")));

/* ── Horizontal Category Button ── */
function CategoryButton({ item, onSelect, isActive }) {
  const { t } = useTranslation();
  const handleClick = () => onSelect?.(item.category || item.filter);

  return (
    <button
      className={`category-btn ${isActive ? 'active' : ''} ${item.id === 'apartments' ? 'apartments-btn' : ''}`}
      onClick={handleClick}
      aria-label={t('Browse {title}', { title: item.title })}
    >
      {t(item.title)}
    </button>
  );
}

/* ── Main ── */
export default function CategoryShowcase({ onSelect, selectedCategory = 'all' }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Helper function to build category with translations
  const buildCategoryWithTranslations = (baseCategory) => {
    const categoryId = baseCategory.id;
    const titleKey = `categories.${categoryId}`;
    const descKey = `categoryDescriptions.${categoryId}`;
    
    // Get translated title and description
    const title = t(titleKey);
    const descObj = t(descKey);
    
    // Handle both object and string returns from translation
    const kicker = typeof descObj === 'object' ? descObj.kicker : "";
    const description = typeof descObj === 'object' ? descObj.description : "";
    
    return {
      ...baseCategory,
      title: title || baseCategory.category,
      kicker: kicker || "",
      description: description || ""
    };
  };

  useEffect(() => {
    (async () => {
      try {
        const data = await categoryShowcaseService.getCategoryShowcases({ active: true });
        const active = (data || [])
          .filter(c => c.isActive && !isHiddenCategory(c))
          .sort((a, b) => (a.order || 0) - (b.order || 0));
        setCategories(active);
      } catch {
        setCategories([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const items = (categories.length > 0 ? categories : FALLBACK_CATEGORY_BASE.map(buildCategoryWithTranslations))
    .filter(category => !isHiddenCategory(category));

  // Handle category selection with special logic for apartments
  const handleCategorySelect = (category) => {
    // Special handling for Apartments - navigate directly to apartments page
    if (category === 'Apartments' || category === 'apartments' || category === 'Apartments & Rentals') {
      navigate('/apartments');
    } else if (category === 'All' || category === 'all') {
      navigate('/shop');
    } else {
      // For other categories, navigate to search with category filter
      navigate(`/search?category=${category}`);
    }
    
    // Also call the onSelect prop if provided (for Home page filtering)
    if (onSelect) {
      onSelect(category);
    }
  };

  return (
    <section className="category-showcase-horizontal">
      <div className="container">
        <div className="category-buttons-scroll">
          {items.map((item) => (
            <CategoryButton
              key={item._id || item.id}
              item={item}
              onSelect={handleCategorySelect}
              isActive={selectedCategory === (item.category || item.id)}
            />
          ))}
        </div>
      </div>
      {loading && <p className="cs-loading-text">{t('Loading categories…')}</p>}
    </section>
  );
}
