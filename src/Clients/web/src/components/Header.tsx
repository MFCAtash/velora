import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useHydrated } from '../ssr/useHydrated';
import { BrandMark } from './BrandMark';
import { NotificationCenter } from './NotificationCenter';
import { SiteCommandPalette } from './SiteCommandPalette';
import { ThemeSwitcher } from './ThemeSwitcher';
import { PreferencePanel } from './ui/PreferencePanel';
import { useModalDialog } from './ui/useModalDialog';
import { adminHasRole } from '../admin/adminMetrics';
import { useAuth } from '../auth/useAuth';
import { useCart } from '../cart/useCart';
import { useDiscovery } from '../discovery/discoveryStore';
import { useFeatureFlags } from '../flags/featureFlags';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { Link } from '../i18n/LocalizedLink';
import { stripLocalePrefix } from '../i18n/locale';
import { useI18n } from '../i18n/useI18n';
import { useLocalizedNavigate } from '../i18n/useLocalizedNavigate';
import type { MessageKey } from '../i18n/messages';

interface NavItem {
  to: string;
  label: MessageKey;
  hash?: string;
  count?: number;
}

export function Header() {
  const { t, formatNumber } = useI18n();
  const discovery = useDiscovery();
  const { count: cartCount, openDrawer } = useCart();
  const { user, signOut } = useAuth();
  const flags = useFeatureFlags().flags;
  const location = useLocation();
  const navigate = useLocalizedNavigate();
  // The prerendered document is requested without the current query string; include it in
  // the login return URL only after hydration so the first client render matches the server.
  const hydrated = useHydrated();
  const loginReturnTo = hydrated ? location.pathname + location.search : location.pathname;
  const [menuOpen, setMenuOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  const { dialogRef: menuDialogRef, initialFocusRef: menuCloseRef } = useModalDialog(menuOpen, closeMenu);

  useEffect(() => {
    if (!menuOpen) return;

    // Browser back/forward while the overlay is open changes the route without
    // going through a menu link, so dismiss the dialog on history navigation too.
    function handlePopState() {
      setMenuOpen(false);
    }

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [menuOpen]);

  async function handleSignOut(): Promise<void> {
    await signOut();
    navigate('/');
  }

  const primaryItems: NavItem[] = [
    { to: '/', label: 'header.nav.home' },
    { to: '/catalog', label: 'header.nav.catalog' },
    { to: '/#brands', label: 'header.nav.brands', hash: '#brands' },
    ...(flags['content.articles'] ? [{ to: '/articles', label: 'header.nav.articles' as const }] : []),
    { to: '/sell', label: 'header.nav.sell' },
    { to: '/about', label: 'header.nav.about' }
  ];

  const mobileItems: NavItem[] = [
    ...primaryItems,
    { to: '/favorites', label: 'header.nav.favorites', count: discovery.favoriteIds.length },
    { to: '/cart', label: 'header.nav.cart', count: cartCount },
    ...(flags['content.offline-pack'] ? [{ to: '/offline', label: 'header.nav.offline' as const }] : []),
    user
      ? { to: '/orders', label: 'orders.myOrders' as const }
      : { to: '/login', label: 'header.nav.account' as const }
  ];

  const pathname = stripLocalePrefix(location.pathname);

  function isActive(item: NavItem): boolean {
    if (item.hash) {
      return pathname === '/' && location.hash === item.hash;
    }
    if (item.to === '/') {
      return pathname === '/' && location.hash === '';
    }
    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  }

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <Link className="brand-mark" to="/">
            <span className="brand-glyph">
              <BrandMark className="brand-glyph-svg" />
            </span>
            <span className="brand-text">
              <strong>{t('app.name')}</strong>
              <small>{t('app.tagline')}</small>
            </span>
            <span className="visually-hidden">{t('header.home')}</span>
          </Link>

          <nav className="site-nav" aria-label={t('header.nav.aria')}>
            {primaryItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={isActive(item) ? 'is-active' : undefined}
                aria-current={isActive(item) ? 'page' : undefined}
              >
                <span>{t(item.label)}</span>
              </Link>
            ))}
          </nav>

          <div className="header-controls">
            <Link className="header-consult" to="/about">
              {t('header.consult')}
              <span aria-hidden="true">↗</span>
            </Link>
            {user ? (
              <div className="account-chip">
                <span className="account-email" title={user.email}>{user.email}</span>
                {adminHasRole(user.roles) ? (
                  <Link className="account-orders-link" to="/admin">{t('admin.nav')}</Link>
                ) : null}
                <Link className="account-orders-link" to="/orders">{t('orders.myOrders')}</Link>
                <button type="button" className="link-button" onClick={() => void handleSignOut()}>
                  {t('auth.logout')}
                </button>
              </div>
            ) : (
              // Render the anonymous action even while the session probe is in flight: the
              // prerendered HTML and the first hydrated pass must match, otherwise the auth
              // response can race the lazy route chunk and trigger a hydration mismatch (#418).
              <Link
                className="button button-ghost account-login"
                to={`/login?returnTo=${encodeURIComponent(loginReturnTo)}`}
              >
                {t('auth.login.submit')}
              </Link>
            )}
            <SiteCommandPalette />
            {user ? <NotificationCenter /> : null}
            <button
              type="button"
              className="header-cart"
              onClick={openDrawer}
              aria-label={cartCount > 0 ? `${t('cart.open')} (${cartCount})` : t('cart.open')}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 5h2l2.2 10.4a1.6 1.6 0 0 0 1.6 1.3h7.9a1.6 1.6 0 0 0 1.6-1.3L21 8H7" />
                <circle cx="10" cy="20" r="1.2" />
                <circle cx="18" cy="20" r="1.2" />
              </svg>
              {cartCount > 0 ? <span className="header-cart-count">{cartCount}</span> : null}
            </button>
            <PreferencePanel />
            <ThemeSwitcher />
            <LanguageSwitch />
            <button
              ref={burgerRef}
              type="button"
              className="header-burger"
              onClick={() => setMenuOpen(true)}
              aria-label={t('header.menu.open')}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <div ref={menuDialogRef} tabIndex={-1} className="mobile-menu" role="dialog" aria-modal="true" aria-labelledby="mobile-menu-title">
          <div className="shell mobile-menu-top">
            <span className="mobile-menu-brand">{t('app.name')}</span>
            <button
              ref={menuCloseRef}
              type="button"
              className="mobile-menu-close"
              onClick={closeMenu}
              aria-label={t('header.menu.close')}
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <div className="shell mobile-menu-body">
            <h2 id="mobile-menu-title" className="visually-hidden">{t('header.menu.title')}</h2>
            <nav aria-label={t('header.menu.nav')}>
              <ol className="mobile-menu-list">
                {mobileItems.map((item, index) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className={isActive(item) ? 'is-active' : undefined}
                      aria-current={isActive(item) ? 'page' : undefined}
                      onClick={() => setMenuOpen(false)}
                    >
                      <span className="mobile-menu-index" aria-hidden="true">
                        {formatNumber(index + 1)}
                      </span>
                      <span>{t(item.label)}</span>
                      {item.count ? <span className="mobile-menu-count">{formatNumber(item.count)}</span> : null}
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="mobile-menu-foot">
              {user ? (
                <>
                  <span className="account-email">{user.email}</span>
                  <button type="button" className="link-button" onClick={() => void handleSignOut()}>
                    {t('auth.logout')}
                  </button>
                </>
              ) : (
                <>
                  <span>{t('app.tagline')}</span>
                  <span>{t('hero.kicker')}</span>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
