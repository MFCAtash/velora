import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteLayout } from './components/SiteLayout';
import { AuthProvider } from './auth/AuthProvider';
import { CartProvider } from './cart/CartProvider';
import { CartDrawer } from './components/CartDrawer';
import { FocusModeController } from './components/experience/FocusModeController';
import { ToastHost } from './components/experience/ToastHost';
import { installMotionDirectorDebug } from './experience/motionDirector';
import { ReferencePriceProvider } from './reference/ReferencePriceProvider';
import { ThemeProvider } from './theme/ThemeProvider';
import { FeatureFlagsBoot } from './flags/FeatureFlagsBoot';
import { FeatureGate } from './flags/FeatureGate';
import { useI18n } from './i18n/useI18n';

const Home = lazy(() => import('./components/Home').then((m) => ({ default: m.Home })));
const VehicleDetailPage = lazy(() => import('./components/VehicleDetailPage').then((m) => ({ default: m.VehicleDetailPage })));
const ListingDetailPage = lazy(() => import('./components/ListingDetailPage').then((m) => ({ default: m.ListingDetailPage })));
const ComparePage = lazy(() => import('./components/ComparePage').then((m) => ({ default: m.ComparePage })));
const FavoritesPage = lazy(() => import('./components/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const GaragePage = lazy(() => import('./components/GaragePage').then((m) => ({ default: m.GaragePage })));
const AlertsPage = lazy(() => import('./components/AlertsPage').then((m) => ({ default: m.AlertsPage })));
const AdminConsolePage = lazy(() => import('./components/AdminConsolePage').then((m) => ({ default: m.AdminConsolePage })));
const CrmPipelinePage = lazy(() => import('./components/CrmPipelinePage').then((m) => ({ default: m.CrmPipelinePage })));
const OrderTrackingPage = lazy(() => import('./components/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })));
const SalesPage = lazy(() => import('./components/SalesPage').then((m) => ({ default: m.SalesPage })));
const SellerPage = lazy(() => import('./components/SellerPage').then((m) => ({ default: m.SellerPage })));
const NotFound = lazy(() => import('./components/NotFound').then((m) => ({ default: m.NotFound })));
const LoginPage = lazy(() => import('./components/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./components/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const VerifyEmailPage = lazy(() => import('./components/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })));
const ForgotPasswordPage = lazy(() => import('./components/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./components/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const MfaPage = lazy(() => import('./components/auth/MfaPage').then((m) => ({ default: m.MfaPage })));
const CatalogPage = lazy(() => import('./components/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const AboutPage = lazy(() => import('./components/AboutPage').then((m) => ({ default: m.AboutPage })));
const StyleGuidePage = lazy(() => import('./components/StyleGuidePage').then((m) => ({ default: m.StyleGuidePage })));
const CartPage = lazy(() => import('./components/CartPage').then((m) => ({ default: m.CartPage })));
const AccountPage = lazy(() => import('./components/AccountPage').then((m) => ({ default: m.AccountPage })));
const PaymentTrackingPage = lazy(() => import('./components/PaymentTrackingPage').then((m) => ({ default: m.PaymentTrackingPage })));
const ArticlesPage = lazy(() => import('./components/content/ArticlesPage').then((m) => ({ default: m.ArticlesPage })));
const ArticleReaderPage = lazy(() => import('./components/content/ArticleReaderPage').then((m) => ({ default: m.ArticleReaderPage })));
const OfflinePackPage = lazy(() => import('./components/content/OfflinePackPage').then((m) => ({ default: m.OfflinePackPage })));

interface AppRoute {
  path: string;
  element: ReactNode;
}

const siteRoutes: AppRoute[] = [
  { path: '/', element: <Home /> },
  { path: '/vehicles/:slug', element: <VehicleDetailPage /> },
  { path: '/listings/:reference', element: <ListingDetailPage /> },
  { path: '/catalog', element: <CatalogPage /> },
  { path: '/articles', element: <FeatureGate flag="content.articles"><ArticlesPage /></FeatureGate> },
  { path: '/articles/:slug', element: <FeatureGate flag="content.articles"><ArticleReaderPage /></FeatureGate> },
  { path: '/offline', element: <FeatureGate flag="content.offline-pack"><OfflinePackPage /></FeatureGate> },
  { path: '/about', element: <AboutPage /> },
  { path: '/styleguide', element: <StyleGuidePage /> },
  { path: '/cart', element: <CartPage /> },
  { path: '/compare', element: <ComparePage /> },
  { path: '/favorites', element: <FavoritesPage /> },
  { path: '/garage', element: <GaragePage /> },
  { path: '/alerts', element: <AlertsPage /> },
  { path: '/orders', element: <OrderTrackingPage /> },
  { path: '/account', element: <AccountPage /> },
  { path: '/payments/:id', element: <PaymentTrackingPage /> },
  { path: '/admin', element: <AdminConsolePage /> },
  { path: '/crm', element: <CrmPipelinePage /> },
  { path: '/sales', element: <SalesPage /> },
  { path: '/sell', element: <SellerPage /> },
];

const authRoutes: AppRoute[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/mfa', element: <MfaPage /> },
];

function localizedRoutePath(path: string, english: boolean): string {
  if (!english) return path;
  return path === '/' ? '/en' : `/en${path}`;
}

function localeRoutes(english: boolean) {
  return (
    <>
      <Route element={<SiteLayout />}>
        {siteRoutes.map((route) => (
          <Route
            key={route.path}
            path={localizedRoutePath(route.path, english)}
            element={route.element}
          />
        ))}
        <Route path={english ? '/en/*' : '*'} element={<NotFound />} />
      </Route>
      {authRoutes.map((route) => (
        <Route
          key={route.path}
          path={localizedRoutePath(route.path, english)}
          element={route.element}
        />
      ))}
    </>
  );
}

function LoadingFallback() {
  const { t } = useI18n();
  return (
    <div className="state-box" role="status">
      <p>{t('app.loading')}</p>
    </div>
  );
}

export default function App() {
  useEffect(() => installMotionDirectorDebug(), []);
  return (
    <ThemeProvider>
      <FeatureFlagsBoot />
      <AuthProvider>
        <CartProvider>
          <ReferencePriceProvider>
            <Suspense fallback={<LoadingFallback />}>
              <Routes>
                {localeRoutes(false)}
                {localeRoutes(true)}
              </Routes>
            </Suspense>
            <CartDrawer />
            <FocusModeController />
            <ToastHost />
          </ReferencePriceProvider>
        </CartProvider>
      </AuthProvider>
      {/* Compare tray is rendered on catalog; Compare/Favorites pages keep their own controls. */}
    </ThemeProvider>
  );
}
