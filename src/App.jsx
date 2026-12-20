import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import PublicLayout from './components/layout/PublicLayout';
import PortalLayout from './components/layout/PortalLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { PageLoader } from './components/common/States';
import { isConfigured } from './lib/supabase';

// Public
const Home = lazy(() => import('./pages/public/Home'));
const About = lazy(() => import('./pages/public/About'));
const Products = lazy(() => import('./pages/public/Products'));
const ProductDetail = lazy(() => import('./pages/public/ProductDetail'));
const Gallery = lazy(() => import('./pages/public/Gallery'));
const Articles = lazy(() => import('./pages/public/Articles'));
const ArticleDetail = lazy(() => import('./pages/public/ArticleDetail'));
const Faq = lazy(() => import('./pages/public/Faq'));
const Contact = lazy(() => import('./pages/public/Contact'));
const Privacy = lazy(() => import('./pages/public/Privacy'));
const RequestQuotation = lazy(() => import('./pages/public/RequestQuotation'));
const NotFound = lazy(() => import('./pages/public/NotFound'));
// Auth
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
// Customer
const AccountOverview = lazy(() => import('./pages/account/Overview'));
const AccountQuotations = lazy(() => import('./pages/account/Quotations'));
const AccountQuotationDetail = lazy(() => import('./pages/account/QuotationDetail'));
const AccountMessages = lazy(() => import('./pages/account/Messages'));
const AccountPayments = lazy(() => import('./pages/account/Payments'));
const AccountPay = lazy(() => import('./pages/account/Pay'));
const AccountSettings = lazy(() => import('./pages/account/Settings'));
const QuotationDocument = lazy(() => import('./pages/account/QuotationDocument'));
// Admin
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminQuotations = lazy(() => import('./pages/admin/Quotations'));
const AdminQuotationDetail = lazy(() => import('./pages/admin/QuotationDetail'));
const AdminMessages = lazy(() => import('./pages/admin/Messages'));
const AdminPayments = lazy(() => import('./pages/admin/Payments'));
const AdminProduction = lazy(() => import('./pages/admin/Production'));
const AdminInstallations = lazy(() => import('./pages/admin/Installations'));
const AdminMaterials = lazy(() => import('./pages/admin/Materials'));
const AdminProducts = lazy(() => import('./pages/admin/Products'));
const AdminGallery = lazy(() => import('./pages/admin/Gallery'));
const AdminArticles = lazy(() => import('./pages/admin/Articles'));
const AdminReviews = lazy(() => import('./pages/admin/Reviews'));
const AdminReports = lazy(() => import('./pages/admin/Reports'));
const AdminTeam = lazy(() => import('./pages/admin/Team'));
const AdminSettings = lazy(() => import('./pages/admin/Settings'));

function SetupNotice() {
  return (
    <div className="container" style={{ padding: '96px 24px' }}>
      <div className="card" style={{ maxWidth: 680 }}>
        <h1 style={{ fontSize: 28 }}>Connect Supabase to continue</h1>
        <p className="muted">
          Copy <code>.env.example</code> to <code>.env.local</code>, add your Supabase URL and publishable key, then restart <code>npm run dev</code>. On
          Vercel, add the same variables under Project Settings → Environment Variables.
        </p>
      </div>
    </div>
  );
}

const TEAM = ['admin', 'staff', 'installer'];
const STAFF = ['admin', 'staff'];
const ADMIN = ['admin'];

export default function App() {
  if (!isConfigured) return <SetupNotice />;
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:slug" element={<ProductDetail />} />
          <Route path="gallery" element={<Gallery />} />
          <Route path="articles" element={<Articles />} />
          <Route path="articles/:slug" element={<ArticleDetail />} />
          <Route path="faq" element={<Faq />} />
          <Route path="contact" element={<Contact />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="request-quotation" element={<RequestQuotation />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedRoute />}>
          <Route path="account" element={<PortalLayout area="account" />}>
            <Route index element={<AccountOverview />} />
            <Route path="quotations" element={<AccountQuotations />} />
            <Route path="quotations/:id" element={<AccountQuotationDetail />} />
            <Route path="quotations/:id/document" element={<QuotationDocument />} />
            <Route path="messages" element={<AccountMessages />} />
            <Route path="payments" element={<AccountPayments />} />
            <Route path="payments/new" element={<AccountPay />} />
            <Route path="settings" element={<AccountSettings />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={TEAM} />}>
          <Route path="admin" element={<PortalLayout area="admin" />}>
            <Route index element={<AdminDashboard />} />
            <Route path="production" element={<AdminProduction />} />
            <Route path="installations" element={<AdminInstallations />} />
            <Route path="materials" element={<AdminMaterials />} />
            <Route element={<ProtectedRoute roles={STAFF} />}>
              <Route path="quotations" element={<AdminQuotations />} />
              <Route path="quotations/:id" element={<AdminQuotationDetail />} />
              <Route path="quotations/:id/document" element={<QuotationDocument />} />
              <Route path="messages" element={<AdminMessages />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="gallery" element={<AdminGallery />} />
              <Route path="articles" element={<AdminArticles />} />
              <Route path="reviews" element={<AdminReviews />} />
            </Route>
            <Route element={<ProtectedRoute roles={ADMIN} />}>
              <Route path="reports" element={<AdminReports />} />
              <Route path="team" element={<AdminTeam />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
