import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteLayout } from './components/SiteLayout';
import { AuthProvider } from './auth/AuthProvider';
import { CartProvider } from './cart/CartProvider';
import { CartDrawer } from './components/CartDrawer';
import { ReferencePriceProvider } from './reference/ReferencePriceProvider';
import { ThemeProvider } from './theme/ThemeProvider';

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

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <ReferencePriceProvider>
            <Suspense fallback={<div className="state-box" role="status"><p>Loading…</p></div>}>
              <Routes>
                <Route element={<SiteLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/vehicles/:slug" element={<VehicleDetailPage />} />
                  <Route path="/listings/:reference" element={<ListingDetailPage />} />
                  <Route path="/catalog" element={<CatalogPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/styleguide" element={<StyleGuidePage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/compare" element={<ComparePage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/garage" element={<GaragePage />} />
                  <Route path="/alerts" element={<AlertsPage />} />
                  <Route path="/orders" element={<OrderTrackingPage />} />
                  <Route path="/admin" element={<AdminConsolePage />} />
                  <Route path="/crm" element={<CrmPipelinePage />} />
                  <Route path="/sales" element={<SalesPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/mfa" element={<MfaPage />} />
              </Routes>
            </Suspense>
            <CartDrawer />
          </ReferencePriceProvider>
        </CartProvider>
      </AuthProvider>
      {/* Compare tray is rendered on catalog; Compare/Favorites pages keep their own controls. */}
    </ThemeProvider>
  );
}
