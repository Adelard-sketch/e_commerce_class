import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom';

import Home from './pages/Home';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { ChatNotificationsProvider } from './context/ChatNotificationsContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import NavBar from './components/layout/NavBar';
import Footer from './components/common/Footer';
import { CityPrompt } from './components/common/PreferenceControls';
import { PageLoader } from './components/ui';
import { useTranslation } from './hooks/useTranslation';

// Every other page is split into its own chunk and loaded on demand.
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Forgot = lazy(() => import('./pages/Forgot'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Shop = lazy(() => import('./pages/Shop'));
const Product = lazy(() => import('./pages/Product'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Payment = lazy(() => import('./pages/Payment'));
const PaymentComplete = lazy(() => import('./pages/PaymentComplete'));
const CheckoutSuccess = lazy(() => import('./pages/CheckoutSuccess'));
const Chat = lazy(() => import('./pages/Chat'));
const ChatRedirect = lazy(() => import('./pages/Chat').then((m) => ({ default: m.ChatRedirect })));
const Apartments = lazy(() => import('./pages/Apartments'));
const ApartmentDetail = lazy(() => import('./pages/ApartmentDetail'));
const AgentApply = lazy(() => import('./pages/AgentApply'));

// Dashboards share one layout.
const DashboardLayout = lazy(() => import('./components/dashboard/DashboardLayout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Orders = lazy(() => import('./pages/Orders'));
const AgentDashboard = lazy(() => import('./pages/AgentDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminOrders = lazy(() => import('./pages/AdminOrders'));
const AdminProductList = lazy(() => import('./pages/AdminProductList'));
const AdminProductEdit = lazy(() => import('./pages/AdminProductEdit'));
const AdminApartments = lazy(() => import('./pages/AdminApartments'));
const AdminRentals = lazy(() => import('./pages/AdminRentals'));
const AdminCategoryShowcase = lazy(() => import('./pages/AdminCategoryShowcase'));
const AdminBanners = lazy(() => import('./pages/AdminBanners'));
const AdminDeals = lazy(() => import('./pages/AdminDeals'));
const AdminPromos = lazy(() => import('./pages/AdminPromos'));
const AdminAgents = lazy(() => import('./pages/AdminAgents'));
const AgentOnboard = lazy(() => import('./pages/AgentOnboard'));
const AdminPayments = lazy(() => import('./pages/AdminPayments'));
const AdminReports = lazy(() => import('./pages/AdminReports'));
const AdminLocations = lazy(() => import('./pages/AdminLocations'));
const AdminCurrency = lazy(() => import('./pages/AdminCurrency'));

function PublicLayout() {
  return (
    <div className="app-shell">
      <NavBar />
      <CityPrompt />
      <div className="app-main">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </div>
      <Footer />
    </div>
  );
}

function ProtectedDashboard({ role }) {
  return (
    <ProtectedRoute requiredRole={role}>
      <DashboardLayout>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </DashboardLayout>
    </ProtectedRoute>
  );
}

function CategoryRedirect() {
  const { slug } = useParams();
  return <Navigate to={slug && slug !== 'all' ? `/shop?category=${encodeURIComponent(slug)}` : '/shop'} replace />;
}

function LegacyProductEditRedirect() {
  const { id } = useParams();
  return <Navigate to={`/admin/products/${id}/edit`} replace />;
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="ys-container" style={{ padding: '64px 16px', textAlign: 'center' }}>
      <h1 className="ys-page-title">{t('Page not found')}</h1>
      <p className="ys-page-sub">{t('The page you are looking for does not exist or has moved.')}</p>
      <p style={{ marginTop: 20 }}><a className="ys-btn ys-btn-primary" href={`${process.env.PUBLIC_URL || ''}/`}>{t('Go to the homepage')}</a></p>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <CartProvider>
        <AuthProvider>
          <PreferencesProvider>
            <ChatNotificationsProvider>
              <BrowserRouter basename={process.env.PUBLIC_URL || '/'} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route element={<PublicLayout />}>
                      <Route path="/" element={<Home />} />
                      <Route path="/shop" element={<Shop />} />
                      <Route path="/apartments" element={<Apartments />} />
                      <Route path="/apartment/:id" element={<ApartmentDetail />} />
                      <Route path="/search" element={<Shop />} />
                      <Route path="/category/:slug" element={<CategoryRedirect />} />
                      <Route path="/shoes" element={<Navigate to="/shop?category=Shoes" replace />} />
                      <Route path="/product/:id" element={<Product />} />
                      <Route path="/cart" element={<Cart />} />
                      <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
                      <Route path="/payment" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
                      <Route path="/payment/complete" element={<ProtectedRoute><PaymentComplete /></ProtectedRoute>} />
                      <Route path="/checkout-success" element={<ProtectedRoute><CheckoutSuccess /></ProtectedRoute>} />
                      <Route path="/chat" element={<ProtectedRoute><ChatRedirect /></ProtectedRoute>} />
                      <Route path="/agent/apply" element={<ProtectedRoute><AgentApply /></ProtectedRoute>} />
                      <Route path="/login" element={<Login />} />
                      <Route path="/register" element={<Register />} />
                      <Route path="/forgot" element={<Forgot />} />
                      <Route path="/reset-password" element={<ResetPassword />} />
                      <Route path="*" element={<NotFound />} />
                    </Route>

                    {/* Customer area (any signed-in user) */}
                    <Route element={<ProtectedDashboard />}>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/orders" element={<Orders />} />
                      <Route path="/messages" element={<Chat />} />
                    </Route>

                    {/* Agent area */}
                    <Route element={<ProtectedDashboard role="agent" />}>
                      <Route path="/agent/dashboard" element={<AgentDashboard />} />
                    </Route>

                    {/* Admin area */}
                    <Route path="/admin" element={<ProtectedDashboard role="admin" />}>
                      <Route index element={<Navigate to="dashboard" replace />} />
                      <Route path="dashboard" element={<AdminDashboard />} />
                      <Route path="orders" element={<AdminOrders />} />
                      <Route path="products" element={<AdminProductList />} />
                      <Route path="products/new" element={<AdminProductEdit />} />
                      <Route path="products/:id/edit" element={<AdminProductEdit />} />
                      <Route path="products/list" element={<Navigate to="/admin/products" replace />} />
                      <Route path="products/edit/:id" element={<LegacyProductEditRedirect />} />
                      <Route path="apartments" element={<AdminApartments />} />
                      <Route path="rentals" element={<AdminRentals />} />
                      <Route path="categories" element={<AdminCategoryShowcase />} />
                      <Route path="banners" element={<AdminBanners />} />
                      <Route path="deals" element={<AdminDeals />} />
                      <Route path="promos" element={<AdminPromos />} />
                      <Route path="promo" element={<Navigate to="/admin/promos" replace />} />
                      <Route path="agents" element={<AdminAgents />} />
                      <Route path="agents/new" element={<AgentOnboard />} />
                      <Route path="payments" element={<AdminPayments />} />
                      <Route path="reports" element={<AdminReports />} />
                      <Route path="chats" element={<Chat support />} />
                      <Route path="locations" element={<AdminLocations />} />
                      <Route path="currency" element={<AdminCurrency />} />
                      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
                    </Route>
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </ChatNotificationsProvider>
          </PreferencesProvider>
        </AuthProvider>
      </CartProvider>
    </ToastProvider>
  );
}
