import { Suspense, useEffect, useLayoutEffect } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation, useNavigationType, useRouteError, isRouteErrorResponse, Link } from 'react-router';
import { Home, RefreshCw } from 'lucide-react';
import { CartDrawer } from '@/components/layout/CartDrawer';
import { Footer } from '@/components/layout/Footer';
import { MobileMenu } from '@/components/layout/MobileMenu';
import { Navbar } from '@/components/layout/Navbar';
import { Button, ButtonLink, PageLoader, Toaster } from '@/components/ui';
import { useAuthBootstrap } from '@/features/auth/hooks';
import { t } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';

export function AppShell() {
  useAuthBootstrap();
  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
      <Toaster />
      <ScrollRestoration getKey={(location) => location.pathname} />
    </>
  );
}

/**
 * Lazy routes commit after React Router's own scroll reset has already run, so new pages
 * scroll to top when they actually mount (back/forward and #hash navigations are left alone).
 */
export function ScrollToTopOnMount() {
  const navigationType = useNavigationType();
  const { hash } = useLocation();
  useLayoutEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function StoreLayout() {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-[100] rounded-lg bg-white px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:shadow-pop">
        {t('Skip to content')}
      </a>
      <Navbar />
      <main id="main" className="flex-1">
        <Suspense fallback={<PageLoader />}>
          <div key={location.pathname} className="animate-fade-in">
            <ScrollToTopOnMount />
            <Outlet />
          </div>
        </Suspense>
      </main>
      <Footer />
      <CartDrawer />
      <MobileMenu />
    </div>
  );
}

/** Open to guests, but only once we know whether the visitor is signed in. */
export function AuthReady() {
  return useAuthStore((s) => s.status) === 'loading' ? <PageLoader /> : <Outlet />;
}

export function RequireAuth({ admin = false }: { admin?: boolean }) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  if (status === 'loading') return <PageLoader />;
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user?.role !== 'ADMIN') return <Navigate to="/" replace />;
  return <Outlet />;
}

export function GuestOnly() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  if (status === 'loading') return <PageLoader />;
  if (status === 'authenticated') return <Navigate to={from && from !== '/login' ? from : '/account'} replace />;
  return <Outlet />;
}

export function RouteErrorBoundary() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;
  useEffect(() => {
    if (!is404) console.error(error);
  }, [error, is404]);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <img src={is404 ? '/images/banners/not-found.svg' : '/images/banners/no-results.svg'} alt="" className="mb-8 h-48" />
      <h1 className="text-3xl font-bold text-slate-900">{is404 ? t('Page not found') : t('Something went wrong')}</h1>
      <p className="mt-3 max-w-md text-slate-500">
        {is404 ? t('The page you’re looking for doesn’t exist or has been moved.') : t('An unexpected error occurred. Please refresh the page or head back home.')}
      </p>
      <div className="mt-8 flex gap-3">
        <Button variant="outline" leftIcon={<RefreshCw className="size-4" />} onClick={() => window.location.reload()}>
          {t('Reload')}
        </Button>
        <ButtonLink to="/" reloadDocument>
          <Home className="size-4" /> {t('Go home')}
        </ButtonLink>
      </div>
      <Link to="/contact" reloadDocument className="mt-6 text-sm text-slate-500 underline-offset-4 hover:underline">
        {t('Contact support')}
      </Link>
    </div>
  );
}
