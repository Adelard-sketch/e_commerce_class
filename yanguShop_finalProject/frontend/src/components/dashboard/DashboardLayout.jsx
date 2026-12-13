import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { ChevronsLeft, ChevronsRight, ExternalLink, LogOut, Menu, X } from 'lucide-react';
import useAuth from '../../hooks/useAuth';
import { navForRole } from './navigation';
import { useTranslation } from '../../hooks/useTranslation';
import { useChatNotifications } from '../../context/ChatNotificationsContext';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { CurrencySelect } from '../common/PreferenceControls';
import logo from '../../assets/logo.svg';
import './DashboardLayout.css';

const COLLAPSE_KEY = 'ys.sidebarCollapsed';

/**
 * Shared shell for the admin, agent and customer dashboards:
 * sectioned sidebar with icons and an active state, collapsible on desktop,
 * an off-canvas drawer on tablets/phones, and a top bar aligned with the content.
 */
export default function DashboardLayout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { unread } = useChatNotifications();
  const { sections, label } = useMemo(() => navForRole(user?.role), [user?.role]);
  const roleName = { admin: t('Administrator'), agent: t('Agent'), customer: t('Customer') }[user?.role] || '';
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((value) => {
      try { localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1'); } catch { /* storage unavailable */ }
      return !value;
    });
  }, []);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => { setDrawerOpen(false); }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [drawerOpen]);

  const currentItem = useMemo(() => {
    const items = sections.flatMap((s) => s.items);
    return items
      .filter((item) => matchPath({ path: item.to, end: false }, location.pathname))
      .sort((a, b) => b.to.length - a.to.length)[0];
  }, [sections, location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const initials = (user?.name || 'U').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className={`dl-shell${collapsed ? ' is-collapsed' : ''}${drawerOpen ? ' drawer-open' : ''}`}>
      <a href="#dl-main" className="dl-skip">{t('Skip to content')}</a>

      <aside className="dl-sidebar" aria-label={t('{section} navigation', { section: t(label) })}>
        <div className="dl-brand">
          <Link to="/" className="dl-brand-link" aria-label={t('YanguShop home')}>
            <img src={logo} alt="" className="dl-logo" width="34" height="34" />
            <span className="dl-brand-text">
              <strong>{t('YanguShop')}</strong>
              <small>{t(label)}</small>
            </span>
          </Link>
          <button type="button" className="dl-drawer-close ys-icon-btn" onClick={() => setDrawerOpen(false)} aria-label={t('Close menu')}>
            <X size={18} />
          </button>
        </div>

        <nav className="dl-nav">
          {sections.map((section) => (
            <div className="dl-section" key={section.title}>
              <p className="dl-section-title">{t(section.title)}</p>
              <ul>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentItem?.to === item.to;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={`dl-link${isActive ? ' active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        title={collapsed ? t(item.label) : undefined}
                      >
                        <Icon size={18} aria-hidden="true" />
                        <span className="dl-link-label">{t(item.label)}</span>
                        {item.badge === 'chat' && unread > 0 && (
                          <span className="dl-badge" aria-label={t('{count} unread', { count: unread })}>{unread > 99 ? '99+' : unread}</span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="dl-sidebar-footer">
          <button type="button" className="dl-collapse-btn" onClick={toggleCollapsed} aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}>
            {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
            <span className="dl-link-label">{t('Collapse')}</span>
          </button>
        </div>
      </aside>

      <div className="dl-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />

      <div className="dl-body">
        <header className="dl-topbar">
          <button type="button" className="dl-menu-btn ys-icon-btn" onClick={() => setDrawerOpen(true)} aria-label={t('Open menu')} aria-expanded={drawerOpen}>
            <Menu size={20} />
          </button>
          <p className="dl-topbar-title">{t(currentItem?.label || label)}</p>
          <div className="dl-topbar-actions">
            <div className="dl-prefs">
              <LanguageSwitcher />
              <CurrencySelect compact />
            </div>
            <Link to="/" className="ys-btn ys-btn-ghost ys-btn-sm dl-store-link">
              <ExternalLink size={16} aria-hidden="true" />
              <span>{t('View store')}</span>
            </Link>
            <div className="dl-user" title={user?.email}>
              <span className="dl-avatar" aria-hidden="true">{initials}</span>
              <span className="dl-user-meta">
                <strong>{user?.name || t('Account')}</strong>
                <small>{roleName}</small>
              </span>
            </div>
            <button type="button" className="ys-icon-btn" onClick={handleLogout} aria-label={t('Log out')} title={t('Log out')}>
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <main id="dl-main" className="dl-main" tabIndex={-1}>
          {children || <Outlet />}
        </main>
      </div>
    </div>
  );
}
