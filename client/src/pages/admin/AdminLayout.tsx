import {
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  ShoppingBag,
  Star,
  Tag,
  TicketPercent,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { LanguageSwitch } from '@/components/layout/LanguageSwitch';
import { Drawer, PageLoader } from '@/components/ui';
import { ScrollToTopOnMount } from '@/app/layouts';
import { InitialsAvatar } from '@/features/admin/components/AdminUI';
import { initials } from '@/features/admin/utils';
import { useLogout } from '@/features/auth/hooks';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { STORE } from '@shop/shared';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: t('General'),
    items: [
      { to: '/admin', label: t('Dashboard'), icon: LayoutDashboard, end: true },
      { to: '/admin/orders', label: t('Orders'), icon: ShoppingBag },
    ],
  },
  {
    label: t('Catalog'),
    items: [
      { to: '/admin/products', label: t('Products'), icon: Package },
      { to: '/admin/categories', label: t('Categories'), icon: FolderTree },
      { to: '/admin/brands', label: t('Brands'), icon: Tag },
    ],
  },
  {
    label: t('People'),
    items: [
      { to: '/admin/users', label: t('Customers'), icon: Users },
      { to: '/admin/reviews', label: t('Reviews'), icon: Star },
    ],
  },
  {
    label: t('Marketing & support'),
    items: [
      { to: '/admin/coupons', label: t('Coupons'), icon: TicketPercent },
      { to: '/admin/messages', label: t('Messages'), icon: Mail },
    ],
  },
];

function AdminLogo({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/admin" onClick={onClick} className="flex items-center gap-2.5" aria-label={t('Admin dashboard')}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 shadow-sm shadow-brand-600/30">
        <svg viewBox="0 0 24 24" className="size-4.5 text-white" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8h12l-1 12H7L6 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      </span>
      <span className="text-[15px] font-bold tracking-tight text-slate-900">
        {STORE.shortName} <span className="font-medium text-slate-500">{t('Admin')}</span>
      </span>
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();

  const signOut = () =>
    logout.mutate(undefined, {
      onSettled: () => {
        toast.success(t('Signed out'));
        navigate('/', { replace: true });
      },
    });

  return (
    <div className="flex h-full flex-col">
      <nav aria-label={t('Admin')} className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon className={cn('size-4.5 shrink-0', isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600')} aria-hidden />
                        {label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t border-slate-200 p-3">
        <LanguageSwitch className="ml-3" />
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <ExternalLink className="size-4.5 text-slate-400" aria-hidden /> {t('View store')}
        </Link>
        {user && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <InitialsAvatar text={initials(user.firstName, user.lastName)} seed={user.id} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user.firstName} {user.lastName}
              </p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              disabled={logout.isPending}
              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white hover:text-rose-600 disabled:opacity-50"
              aria-label={t('Sign out')}
              title={t('Sign out')}
            >
              <LogOut className="size-4.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-slate-50">
      <a
        href="#admin-main"
        className="sr-only z-[100] rounded-lg bg-white px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:shadow-pop"
      >
        {t('Skip to content')}
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-slate-200 px-5">
          <AdminLogo />
        </div>
        <SidebarContent />
      </aside>

      <Drawer open={open} onClose={() => setOpen(false)} side="left" title={t('Admin')} className="max-w-[18rem]">
        <SidebarContent onNavigate={() => setOpen(false)} />
      </Drawer>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="-ml-1.5 rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              aria-label={t('Open navigation')}
              aria-expanded={open}
            >
              <Menu className="size-5" />
            </button>
            <AdminLogo />
          </div>
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">
            <ExternalLink className="size-4" aria-hidden /> <span className="hidden sm:inline">{t('View store')}</span>
          </Link>
        </header>

        <main id="admin-main" className="mx-auto w-full max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<PageLoader />}>
            <div key={location.pathname} className="animate-fade-in">
              <ScrollToTopOnMount />
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
