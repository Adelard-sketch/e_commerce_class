import React, { useState, useContext, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo.svg';
import './Header.css';
import { AuthContext } from '../../context/AuthContext';
import { CartContext } from '../../context/CartContext';
import { useTranslation } from '../../hooks/useTranslation';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { CitySelect, CurrencySelect } from '../common/PreferenceControls';
import { useChatNotifications } from '../../context/ChatNotificationsContext';
import { SITE } from '../../config/site';
import { ShoppingCart } from 'lucide-react';

// Module-level constant - avoid recreating on every render
const CATEGORY_STRUCTURE = [
  { value: 'all',         translationKey: 'categories.all' },
  { value: 'Shoes',       translationKey: 'categories.shoes' },
  { value: 'Men',         translationKey: 'categories.mens' },
  { value: 'Women',       translationKey: 'categories.womens' },
  { value: 'Baby',        translationKey: 'categories.baby' },
  { value: 'Phones',      translationKey: 'categories.phones' },
  { value: 'Laptops',     translationKey: 'categories.laptops' },
  { value: 'Electronics', translationKey: 'categories.electronics' },
  { value: 'Apartments',  translationKey: 'categories.apartments' },
  { value: 'Drinks',      translationKey: 'categories.drinks' },
  { value: 'SportFitness', translationKey: 'categories.sportFitness' },
  { value: 'Furniture',   translationKey: 'categories.furniture' },
  { value: 'Agriculture', translationKey: 'categories.agriculture' },
  { value: 'Bags',        translationKey: 'categories.bags' },
];

export default function Header() {
  const { user, logout } = useContext(AuthContext);
  const { items } = useContext(CartContext);
  const { t } = useTranslation();
  const { unread: chatUnread } = useChatNotifications();

  // Map category structure to translated labels
  const CATEGORIES = CATEGORY_STRUCTURE.map(cat => ({
    value: cat.value,
    label: t(cat.translationKey),
  }));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navRef = useRef(null);
  const categoryRef = useRef(null);
  const helpRef = useRef(null);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setCategoryDropdownOpen(false);
        setHelpOpen(false);
        setUserMenuOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (categoryRef.current && !categoryRef.current.contains(e.target)) {
        setCategoryDropdownOpen(false);
      }
      if (helpRef.current && !helpRef.current.contains(e.target)) {
        setHelpOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const toggleMobile = () => setMobileOpen((s) => !s);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = (query || '').trim();
    if (!q) return;
    const searchParams = new URLSearchParams();
    searchParams.set('query', q);
    if (selectedCategory !== 'all') searchParams.set('category', selectedCategory);
    setQuery('');
    navigate(`/search?${searchParams.toString()}`);
    setMobileOpen(false);
  };

  const handleCategorySelect = (categoryValue) => {
    setSelectedCategory(categoryValue);
    setCategoryDropdownOpen(false);
    setQuery('');
    
    // Special handling for Apartments - navigate directly to apartments page
    if (categoryValue === 'Apartments') {
      navigate('/apartments');
      setMobileOpen(false);
      return;
    }
    
    const params = new URLSearchParams();
    if (categoryValue && categoryValue !== 'all') params.set('category', categoryValue);
    navigate(`/search?${params.toString()}`);
    setMobileOpen(false);
  };

  const selectedCategoryLabel =
    CATEGORIES.find((cat) => cat.value === selectedCategory)?.label || 'All';

  const cartCount = items ? items.reduce((acc, it) => acc + (it.qty || 1), 0) : 0;

  return (
    <header className="site-header" role="banner">

      {/* ── PROMO STRIP  */}
      <div className="promo-strip" role="complementary" aria-label={t('Promotional offer')}>
        <div className="container promo-inner">
          <span className="promo-left">{t('promo.holidaySale')}</span>
          <span className="promo-center">{t('promo.upTo50Off')}</span>
          <div className="promo-right">
            <Link to="/" className="promo-cta">{t('promo.shopDeals')}</Link>
          </div>
        </div>
      </div>

      {/* ── TOP BAR ───────────────────────────────────────────── */}
      <div className="topbar">
        <div className="container topbar-inner">

          <p className="topbar-left">
            {/* Shield SVG icon */}
            <svg className="topbar-icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 1.944A11.954 11.954 0 012.166 5C2.056 5.649 2 6.319 2 7c0 5.225 3.34 9.67 8 11.317C14.66 16.67 18 12.225 18 7c0-.682-.057-1.35-.166-2.001A11.954 11.954 0 0110 1.944zM11 14a1 1 0 11-2 0 1 1 0 012 0zm0-7a1 1 0 10-2 0v3a1 1 0 102 0V7z" clipRule="evenodd" />
            </svg>
            {t('header.shopConfidence')}
          </p>

          <div className="topbar-center">
            <Link to="/chat" className="btn-chat" aria-label={chatUnread ? t('Live chat, {count} unread', { count: chatUnread }) : t('Chat with us')}>
              {/* Chat SVG icon */}
              <svg className="chat-ico" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M2 5a2 2 0 012-2h7a2 2 0 012 2v4a2 2 0 01-2 2H9l-3 3v-3H4a2 2 0 01-2-2V5z" />
                <path d="M15 7v2a4 4 0 01-4 4H9.828l-1.766 1.767c.28.149.599.233.938.233h2l3 3v-3h2a2 2 0 002-2V9a2 2 0 00-2-2h-1z" />
              </svg>
              <span className="chat-label">{t('header.liveChat')}</span>
              {chatUnread > 0 && <span className="chat-unread" aria-hidden="true">{chatUnread > 99 ? '99+' : chatUnread}</span>}
            </Link>

            <div className="lang-switcher-topbar">
              <LanguageSwitcher />
            </div>
            <CurrencySelect compact />
            <CitySelect compact />
          </div>

          <nav className="topbar-right" aria-label={t('Support navigation')}>
            <a href={`mailto:${SITE.email}`}>{t('header.contact')}</a>

            <div className="help-dropdown" ref={helpRef}>
              <button
                className="topbar-link-btn"
                onClick={() => setHelpOpen(!helpOpen)}
                aria-expanded={helpOpen}
                aria-haspopup="true"
              >
                {t('header.help')}
                <svg className="chevron-icon" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                  <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                </svg>
              </button>

              {helpOpen && (
                <div className="help-menu" role="menu">
                  <div className="help-item">
                    <strong>{t('Customer support')}</strong>
                    <a href={`mailto:${SITE.email}`} className="help-link" role="menuitem">{SITE.email}</a>
                  </div>
                  <div className="help-item">
                    <strong>{t('Live chat')}</strong>
                    <Link to="/chat" className="help-link" role="menuitem">{t('Open the chat')} →</Link>
                    <p>{t('Ask anything about orders, products and more')}</p>
                  </div>
                  <div className="help-item">
                    <strong>{t('Your orders')}</strong>
                    <Link to="/orders" className="help-link" role="menuitem">{t('Track my orders')} →</Link>
                  </div>
                  <div className="help-item">
                    <strong>{t('Account and security')}</strong>
                    <Link to="/forgot" className="help-link" role="menuitem">{t('Reset my password')} →</Link>
                  </div>
                </div>
              )}
            </div>

            <Link to="/orders">{t('header.trackOrder')}</Link>

            <div className="topbar-icons" aria-hidden="true">
              {/* Wishlist */}
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z"/>
              </svg>
              {/* Bell */}
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 17H5a1 1 0 010-2h10a1 1 0 010 2zM10 2a6 6 0 00-6 6v3l-1 2h14l-1-2V8a6 6 0 00-6-6z"/>
              </svg>
              {/* Envelope */}
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="4" width="16" height="12" rx="2"/>
                <path d="M2 7l8 5 8-5"/>
              </svg>
            </div>
          </nav>

        </div>
      </div>

      {/* ── MAIN HEADER ───────────────────────────────────────── */}
      <div className="mainbar">
        <div className="container main-inner">

          {/* Logo + Hamburger */}
          <div className="logo-group">
            <button
              className={`hamburger ${mobileOpen ? 'open' : ''}`}
              aria-label={mobileOpen ? t('Close menu') : t('Open menu')}
              aria-expanded={mobileOpen}
              onClick={toggleMobile}
            >
              <span></span>
              <span></span>
              <span></span>
            </button>

            <Link to="/" className="logo" aria-label={t('YanguShop — go to homepage')}>
              <img src={logo} alt={t('YanguShop')} className="site-logo" />
            </Link>
          </div>

          {/* Nav Links / Mobile Categories */}
          <nav
            className={`main-nav ${mobileOpen ? 'show' : ''}`}
            ref={navRef}
            aria-label={t('Main navigation')}
          >
            {mobileOpen ? (
              <div className="mobile-categories-menu">
                <div className="mobile-categories-header">
                  <h3>{t('Categories')}</h3>
                  <button 
                    className="mobile-categories-close"
                    onClick={() => setMobileOpen(false)}
                    aria-label={t('Close categories')}
                  >
                    ✕
                  </button>
                </div>
                <ul className="mobile-categories-list">
                  {CATEGORIES.map((cat) => (
                    <li key={cat.value}>
                      <button
                        type="button"
                        className="mobile-category-item"
                        onClick={() => {
                          handleCategorySelect(cat.value);
                          setMobileOpen(false);
                        }}
                      >
                        {t(cat.label)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <NavLink to="/" end onClick={() => setMobileOpen(false)}>{t('navigation.home')}</NavLink>
                <NavLink to="/apartments" onClick={() => setMobileOpen(false)}>
                  <span className="nav-icon">⌂</span>
                  {t('navigation.apartments')}
                </NavLink>
              </>
            )}
          </nav>

          {/* Search */}
          <div className="search-center">
            <form className="search-form search-pill" role="search" onSubmit={handleSearch}>
              <div className="category-dropdown" ref={categoryRef}>
                <button
                  type="button"
                  className="search-cat"
                  onClick={() => setCategoryDropdownOpen(!categoryDropdownOpen)}
                  aria-label={t('Select product category')}
                  aria-expanded={categoryDropdownOpen}
                  aria-haspopup="listbox"
                >
                  {selectedCategoryLabel}
                  <svg className="chevron-icon" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                  </svg>
                </button>

                {categoryDropdownOpen && (
                  <ul className="category-menu" role="listbox" aria-label={t('Product categories')}>
                    {CATEGORIES.map((cat) => (
                      <li key={cat.value} role="option" aria-selected={selectedCategory === cat.value}>
                        <button
                          type="button"
                          className={`category-item ${selectedCategory === cat.value ? 'active' : ''}`}
                          onClick={() => handleCategorySelect(cat.value)}
                        >
                          {t(cat.label)}
                          {selectedCategory === cat.value && (
                            <svg className="check-mark" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                              <path d="M2 7l4 4 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                            </svg>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <input
                aria-label={t('Search products')}
                placeholder={t('header.search')}
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                name="q"
                autoComplete="off"
              />

              <button type="submit" className="search-btn" aria-label={t('Submit search')}>
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="9" cy="9" r="6"/>
                  <path d="M13.5 13.5L18 18"/>
                </svg>
              </button>

              {(query || selectedCategory !== 'all') && (
                <button
                  type="button"
                  className="btn-clear"
                  aria-label={t('Clear search and filters')}
                  onClick={() => { setQuery(''); setSelectedCategory('all'); setCategoryDropdownOpen(false); }}
                >
                  <span className="clear-label">{t('Clear')}</span>
                  <svg className="clear-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M2 2l8 8M10 2l-8 8"/>
                  </svg>
                </button>
              )}
            </form>
          </div>

          {/* Mobile Search Icon */}
          <button
            className="mobile-search-btn"
            aria-label={t('Open search')}
            onClick={() => setMobileSearchOpen(true)}
            title={t('Search products')}
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="9" r="6"/>
              <path d="M13.5 13.5L18 18"/>
            </svg>
          </button>

          {/* Centered Actions — My Orders and Cart */}
          {user && (
            <div className="centered-actions" role="navigation" aria-label={t('Quick actions')}>
              <Link to="/dashboard" className="action-link navlink-text" aria-label={t('navigation.myOrders')}>
                <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"/>
                  <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd"/>
                </svg>
                <span>{t('navigation.myOrders')}</span>
              </Link>

              <Link to="/cart" className="action-link cart" aria-label={t('{t} — {cartCount} item{value}', { t: t('navigation.cart'), cartCount: cartCount, value: cartCount !== 1 ? 's' : '' })}>
                <ShoppingCart className="cart-icon" aria-hidden="true" size={19} />
                {cartCount > 0 && <span className="cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>}
              </Link>
            </div>
          )}

          {/* Actions */}
          <div className="header-actions" role="navigation" aria-label={t('Account and cart')}>

            {user ? (
              <div className="user-section" ref={userMenuRef}>
                <button
                  className="user-pill-btn"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="true"
                  aria-label={t('Account menu for {name}', { name: user.name })}
                >
                  <div className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</div>
                  <div className="user-info">
                    <span className="username">{user.name}</span>
                  </div>
                  <svg className={`chevron-icon ${userMenuOpen ? 'open' : ''}`} viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                    <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                  </svg>
                </button>

                {userMenuOpen && (
                  <div className="user-dropdown" role="menu">
                    {user.role !== 'agent' && user.role !== 'admin' && (
                      <Link to="/agent/apply" className="user-menu-item menu-agent-apply" role="menuitem" onClick={() => setUserMenuOpen(false)}>
                        <span>{t('Become an Agent')}</span>
                      </Link>
                    )}
                    <button
                      className="user-menu-item logout-item"
                      onClick={() => { 
                        setUserMenuOpen(false);
                        logout(); 
                        navigate('/'); 
                      }}
                      role="menuitem"
                      aria-label={t('Log out of your account')}
                    >
                      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M3 3a1 1 0 011 1v12a1 1 0 11-2 0V4a1 1 0 011-1zm7.707 5.293a1 1 0 00-1.414 1.414L9.586 9H6a1 1 0 100 2h3.586l-1.293 1.293a1 1 0 101.414 1.414l3-3a1 1 0 000-1.414l-3-3z" clipRule="evenodd"/>
                      </svg>
                      <span>{t('header.logout')}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="auth-links">
                <Link to="/login" className="auth-link">{t('header.login')}</Link>
                <Link to="/register" className="btn-primary">{t('header.signup')}</Link>
              </div>
            )}

            {/* Agent portal — only for agents */}
            {user?.role === 'agent' && (
              <Link to="/agent/dashboard" className="action-link agent-link" title={t('Agent Portal')}>
                <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M2 10a8 8 0 1116 0A8 8 0 012 10zm5-1a1 1 0 000 2h6a1 1 0 000-2H7z"/>
                </svg>
                <span className="action-label">{t('Portal')}</span>
              </Link>
            )}

            {/* Become an agent — only for logged-in non-agents (not guests, not admins) */}
            {user && user.role !== 'agent' && user.role !== 'admin' && (
              <Link to="/agent/apply" className="action-link agent-apply" title={t('Become an Agent')}>
                {t('Become an Agent')}
              </Link>
            )}

            {/* Admin panel */}
            {user?.role === 'admin' && (
              <Link to="/admin/dashboard" className="action-link admin-link" title={t('Admin Panel')}>
                <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd"/>
                </svg>
                <span className="action-label">{t('Admin')}</span>
              </Link>
            )}

          </div>

        </div>
      </div>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Search Modal */}
      {mobileSearchOpen && (
        <>
          <div
            className="mobile-overlay"
            onClick={() => setMobileSearchOpen(false)}
            aria-hidden="true"
          />
          <div className="mobile-search-modal">
            <div className="mobile-search-header">
              <button
                className="mobile-search-close"
                onClick={() => setMobileSearchOpen(false)}
                aria-label={t('Close search')}
              >
                <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M2 2l8 8M10 2l-8 8"/>
                </svg>
              </button>
              <h2>{t('Search Products')}</h2>
            </div>
            <form className="mobile-search-form" onSubmit={(e) => {
              handleSearch(e);
              setMobileSearchOpen(false);
            }}>
              <div className="mobile-category-dropdown" ref={categoryRef}>
                <button
                  type="button"
                  className="mobile-search-cat"
                  onClick={() => setCategoryDropdownOpen(!categoryDropdownOpen)}
                  aria-label={t('Select product category')}
                  aria-expanded={categoryDropdownOpen}
                  aria-haspopup="listbox"
                >
                  {selectedCategoryLabel}
                  <svg className="chevron-icon" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                  </svg>
                </button>

                {categoryDropdownOpen && (
                  <ul className="mobile-category-menu" role="listbox" aria-label={t('Product categories')}>
                    {CATEGORIES.map((cat) => (
                      <li key={cat.value} role="option" aria-selected={selectedCategory === cat.value}>
                        <button
                          type="button"
                          className={`mobile-category-item ${selectedCategory === cat.value ? 'active' : ''}`}
                          onClick={() => {
                            handleCategorySelect(cat.value);
                            setCategoryDropdownOpen(false);
                          }}
                        >
                          {t(cat.label)}
                          {selectedCategory === cat.value && (
                            <svg className="check-mark" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                              <path d="M2 7l4 4 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                            </svg>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <input
                aria-label={t('Search products')}
                placeholder={t('Search products...')}
                className="mobile-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                name="q"
                autoComplete="off"
                autoFocus
              />

              <button type="submit" className="mobile-search-submit">
                {t('Search')}
              </button>
            </form>
          </div>
        </>
      )}

    </header>
  );
}
