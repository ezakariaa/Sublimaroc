import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import RequireAdmin from './components/RequireAdmin';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import WishlistPage from './pages/WishlistPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderConfirmationPage from './pages/OrderConfirmationPage';
import TrackOrderPage from './pages/TrackOrderPage';
import Print3DPage from './pages/Print3DPage';
import QuotePage from './pages/QuotePage';
import ServicesPage from './pages/ServicesPage';
import ContactPage from './pages/ContactPage';
import AuthPage from './pages/AuthPage';
import EspacePage from './pages/EspacePage';
import MyOrdersPage from './pages/espace/MyOrdersPage';
import MyQuotesPage from './pages/espace/MyQuotesPage';
import NotFoundPage from './pages/NotFoundPage';
import Loading from './components/Loading';

// L'administration est chargée à la demande (non téléchargée par les visiteurs)
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'));
const AdminQuotes = lazy(() => import('./pages/admin/AdminQuotes'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminOptions = lazy(() => import('./pages/admin/AdminOptions'));
const AdminBanners = lazy(() => import('./pages/admin/AdminBanners'));
const AdminPurchases = lazy(() => import('./pages/admin/AdminPurchases'));
const AdminStock = lazy(() => import('./pages/admin/AdminStock'));
const AdminCarriers = lazy(() => import('./pages/admin/AdminCarriers'));
const AdminPayments = lazy(() => import('./pages/admin/AdminPayments'));
const AdminMarketing = lazy(() => import('./pages/admin/AdminMarketing'));
const AdminMessages = lazy(() => import('./pages/admin/AdminMessages'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="boutique" element={<ShopPage />} />
          <Route path="boutique/:categorySlug" element={<ShopPage />} />
          <Route path="produit/:slug" element={<ProductPage />} />
          <Route path="panier" element={<CartPage />} />
          <Route path="favoris" element={<WishlistPage />} />
          <Route path="commande" element={<CheckoutPage />} />
          <Route path="commande/confirmation/:number" element={<OrderConfirmationPage />} />
          <Route path="suivi" element={<TrackOrderPage />} />
          <Route path="impression-3d" element={<Print3DPage />} />
          <Route path="devis" element={<QuotePage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="connexion" element={<AuthPage />} />
          <Route path="espace" element={<EspacePage />} />
          <Route path="espace/commandes" element={<MyOrdersPage />} />
          <Route path="espace/devis" element={<MyQuotesPage />} />
          <Route path="compte" element={<Navigate to="/espace" replace />} />
          <Route
            path="admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
          <Route index element={<Navigate to="/espace" replace />} />
          <Route path="statistiques" element={<AdminDashboard />} />
          <Route path="produits" element={<Navigate to="/espace" replace />} />
          <Route path="produits/boutique" element={<AdminProducts kind="shop" />} />
          <Route path="produits/impression" element={<AdminProducts kind="print" />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="options" element={<AdminOptions />} />
          <Route path="bannieres" element={<AdminBanners />} />
          <Route path="achats" element={<AdminPurchases />} />
          <Route path="stock" element={<AdminStock />} />
          <Route path="livraison" element={<AdminCarriers />} />
          <Route path="paiement" element={<AdminPayments />} />
          <Route path="marketing" element={<AdminMarketing />} />
          <Route path="commandes" element={<AdminOrders />} />
          <Route path="messages" element={<AdminMessages />} />
          <Route path="devis" element={<AdminQuotes />} />
          <Route path="utilisateurs" element={<AdminUsers />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
