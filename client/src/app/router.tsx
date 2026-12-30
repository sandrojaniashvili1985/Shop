import { lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { AppShell, AuthReady, GuestOnly, RequireAuth, RouteErrorBoundary, StoreLayout } from './layouts';

const HomePage = lazy(() => import('@/pages/HomePage'));
const ListingPage = lazy(() => import('@/pages/ListingPage'));
const ProductPage = lazy(() => import('@/pages/ProductPage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const WishlistPage = lazy(() => import('@/pages/WishlistPage'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const OrderSuccessPage = lazy(() => import('@/pages/OrderSuccessPage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const ContactPage = lazy(() => import('@/pages/ContactPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

const AccountLayout = lazy(() => import('@/pages/account/AccountLayout'));
const AccountOverviewPage = lazy(() => import('@/pages/account/AccountOverviewPage'));
const AccountOrdersPage = lazy(() => import('@/pages/account/OrdersPage'));
const AccountOrderDetailPage = lazy(() => import('@/pages/account/OrderDetailPage'));
const AccountAddressesPage = lazy(() => import('@/pages/account/AddressesPage'));
const AccountProfilePage = lazy(() => import('@/pages/account/ProfilePage'));
const AccountSecurityPage = lazy(() => import('@/pages/account/SecurityPage'));

const AdminLayout = lazy(() => import('@/pages/admin/AdminLayout'));
const AdminDashboardPage = lazy(() => import('@/pages/admin/DashboardPage'));
const AdminProductsPage = lazy(() => import('@/pages/admin/ProductsPage'));
const AdminProductFormPage = lazy(() => import('@/pages/admin/ProductFormPage'));
const AdminCategoriesPage = lazy(() => import('@/pages/admin/CategoriesPage'));
const AdminBrandsPage = lazy(() => import('@/pages/admin/BrandsPage'));
const AdminOrdersPage = lazy(() => import('@/pages/admin/OrdersPage'));
const AdminOrderDetailPage = lazy(() => import('@/pages/admin/OrderDetailPage'));
const AdminUsersPage = lazy(() => import('@/pages/admin/UsersPage'));
const AdminReviewsPage = lazy(() => import('@/pages/admin/ReviewsPage'));
const AdminCouponsPage = lazy(() => import('@/pages/admin/CouponsPage'));
const AdminMessagesPage = lazy(() => import('@/pages/admin/MessagesPage'));

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        element: <StoreLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'shop', element: <ListingPage mode="shop" /> },
          { path: 'category/:slug', element: <ListingPage mode="category" /> },
          { path: 'deals', element: <ListingPage mode="deals" /> },
          { path: 'new-arrivals', element: <ListingPage mode="new" /> },
          { path: 'search', element: <ListingPage mode="search" /> },
          { path: 'product/:slug', element: <ProductPage /> },
          { path: 'cart', element: <CartPage /> },
          { path: 'wishlist', element: <WishlistPage /> },
          { path: 'about', element: <AboutPage /> },
          { path: 'contact', element: <ContactPage /> },
          {
            element: <GuestOnly />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
              { path: 'forgot-password', element: <ForgotPasswordPage /> },
              { path: 'reset-password', element: <ResetPasswordPage /> },
            ],
          },
          {
            element: <AuthReady />,
            children: [
              { path: 'checkout', element: <CheckoutPage /> },
              { path: 'order/success/:id', element: <OrderSuccessPage /> },
            ],
          },
          {
            element: <RequireAuth />,
            children: [
              {
                path: 'account',
                element: <AccountLayout />,
                children: [
                  { index: true, element: <AccountOverviewPage /> },
                  { path: 'orders', element: <AccountOrdersPage /> },
                  { path: 'orders/:id', element: <AccountOrderDetailPage /> },
                  { path: 'addresses', element: <AccountAddressesPage /> },
                  { path: 'profile', element: <AccountProfilePage /> },
                  { path: 'security', element: <AccountSecurityPage /> },
                ],
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        path: 'admin',
        element: <RequireAuth admin />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { index: true, element: <AdminDashboardPage /> },
              { path: 'products', element: <AdminProductsPage /> },
              { path: 'products/new', element: <AdminProductFormPage /> },
              { path: 'products/:id', element: <AdminProductFormPage /> },
              { path: 'categories', element: <AdminCategoriesPage /> },
              { path: 'brands', element: <AdminBrandsPage /> },
              { path: 'orders', element: <AdminOrdersPage /> },
              { path: 'orders/:id', element: <AdminOrderDetailPage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'reviews', element: <AdminReviewsPage /> },
              { path: 'coupons', element: <AdminCouponsPage /> },
              { path: 'messages', element: <AdminMessagesPage /> },
            ],
          },
        ],
      },
    ],
  },
]);
