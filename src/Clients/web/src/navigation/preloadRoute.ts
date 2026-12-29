import { stripLocalePrefix } from '../i18n/locale';

/**
 * Loads the lazy chunk for a logical (locale-stripped) path. Route chunks are
 * imported on demand; preloading before a view transition means the new screen
 * can commit without showing a Suspense fallback inside the transition.
 */
export async function preloadRoute(pathname: string): Promise<void> {
  const logical = stripLocalePrefix(pathname);
  if (logical === '/') {
    await import('../components/Home');
    return;
  }
  if (logical.startsWith('/vehicles/')) {
    await import('../components/VehicleDetailPage');
    return;
  }
  if (logical.startsWith('/listings/')) {
    await import('../components/ListingDetailPage');
    return;
  }
  if (logical === '/catalog') {
    await import('../components/CatalogPage');
    return;
  }
  if (logical === '/articles' || logical === '/articles/') {
    await import('../components/content/ArticlesPage');
    return;
  }
  if (logical.startsWith('/articles/')) {
    await import('../components/content/ArticleReaderPage');
    return;
  }
  if (logical === '/offline') {
    await import('../components/content/OfflinePackPage');
    return;
  }
  if (logical === '/about') {
    await import('../components/AboutPage');
    return;
  }
  if (logical === '/styleguide') {
    await import('../components/StyleGuidePage');
    return;
  }
  if (logical === '/cart') {
    await import('../components/CartPage');
    return;
  }
  if (logical === '/compare') {
    await import('../components/ComparePage');
    return;
  }
  if (logical === '/favorites') {
    await import('../components/FavoritesPage');
    return;
  }
  if (logical === '/garage') {
    await import('../components/GaragePage');
    return;
  }
  if (logical === '/alerts') {
    await import('../components/AlertsPage');
    return;
  }
  if (logical === '/orders') {
    await import('../components/OrderTrackingPage');
    return;
  }
  if (logical === '/admin') {
    await import('../components/AdminConsolePage');
    return;
  }
  if (logical === '/crm') {
    await import('../components/CrmPipelinePage');
    return;
  }
  if (logical === '/sales') {
    await import('../components/SalesPage');
    return;
  }
  if (logical === '/sell') {
    await import('../components/SellerPage');
    return;
  }
  if (logical === '/login') {
    await import('../components/auth/LoginPage');
    return;
  }
  if (logical === '/register') {
    await import('../components/auth/RegisterPage');
    return;
  }
  if (logical === '/verify-email') {
    await import('../components/auth/VerifyEmailPage');
    return;
  }
  if (logical === '/forgot-password') {
    await import('../components/auth/ForgotPasswordPage');
    return;
  }
  if (logical === '/reset-password') {
    await import('../components/auth/ResetPasswordPage');
    return;
  }
  if (logical === '/mfa') {
    await import('../components/auth/MfaPage');
  }
}