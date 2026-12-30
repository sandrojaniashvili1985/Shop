import { House, LogOut, MapPin, Package, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { Breadcrumbs } from '@/components/ui';
import { useLogout } from '@/features/auth/hooks';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/account', label: t('Overview'), icon: House, end: true },
  { to: '/account/orders', label: t('Orders'), icon: Package },
  { to: '/account/addresses', label: t('Addresses'), icon: MapPin },
  { to: '/account/profile', label: t('Profile'), icon: UserRound },
  { to: '/account/security', label: t('Security'), icon: ShieldCheck },
];

function initials(firstName?: string, lastName?: string) {
  return `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || '?';
}

export default function AccountLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();

  const signOut = () => {
    navigate('/', { replace: true });
    void logout
      .mutateAsync()
      .catch(() => undefined)
      .finally(() => toast.info(t('You’ve been signed out'), { description: t('See you again soon!') }));
  };

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
      isActive ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    );

  return (
    <div className="container-page py-8 sm:py-12">
      <Breadcrumbs items={[{ label: t('Home'), to: '/' }, { label: t('My account') }]} />

      <header className="mt-5 flex flex-wrap items-center gap-4 sm:gap-5">
        <span
          aria-hidden
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 text-lg font-bold text-white shadow-lg shadow-brand-600/25 sm:size-16 sm:text-xl"
        >
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt="" className="size-full rounded-2xl object-cover" />
          ) : (
            initials(user?.firstName, user?.lastName)
          )}
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{user ? t('Hi, {firstName}', { firstName: user.firstName }) : t('Hi there')}</h1>
          <p className="truncate text-sm text-slate-500">
            {user?.email}
            {user?.createdAt && <span className="hidden sm:inline"> {t('· Member since {createdAt}', { createdAt: formatDate(user.createdAt) })}</span>}
          </p>
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr] xl:gap-12">
        <nav aria-label={t('Account')} className="lg:sticky lg:top-24 lg:self-start">
          <ul className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-col lg:overflow-visible lg:rounded-2xl lg:border lg:border-slate-200 lg:p-2">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={itemClass}>
                  <Icon className="size-4.5" aria-hidden />
                  {label}
                </NavLink>
              </li>
            ))}
            <li className="lg:mt-1 lg:border-t lg:border-slate-100 lg:pt-1">
              <button
                type="button"
                onClick={signOut}
                disabled={logout.isPending}
                className="flex w-full shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="size-4.5" aria-hidden />
                {t('Sign out')}
              </button>
            </li>
          </ul>
        </nav>

        <div className="min-w-0 animate-fade-in">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
