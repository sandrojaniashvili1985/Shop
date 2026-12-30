import {
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Truck,
  User,
  UserCircle2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { FREE_SHIPPING_THRESHOLD } from '@shop/shared';
import { useLogout } from '@/features/auth/hooks';
import { useCart } from '@/features/cart/hooks';
import { useToggleWishlist } from '@/features/wishlist/hooks';
import { useClickOutside } from '@/hooks';
import { cn } from '@/lib/cn';
import { MAIN_NAV } from '@/lib/constants';
import { formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { LanguageSwitch } from './LanguageSwitch';
import { Logo } from './Logo';
import { MegaMenu } from './MegaMenu';
import { SearchAutocomplete } from './SearchAutocomplete';

function AnnouncementBar() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <div className='relative bg-slate-900 text-white'>
      <div className='container-page flex min-h-9 items-center justify-center gap-2 py-1.5 text-xs font-medium max-sm:pr-10 sm:text-sm'>
        <Truck className='hidden size-4 text-brand-300 sm:block' />
        <span>
          {tx('Free standard shipping on orders over {freeShippingThreshold} · Use code {strong} for 10% off', { freeShippingThreshold: formatPrice(FREE_SHIPPING_THRESHOLD), strong: <strong className='text-amber-300'>WELCOME10</strong> })}
        </span>
      </div>
      <button
        onClick={() => setVisible(false)}
        className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white'
        aria-label={t('Dismiss announcement')}
      >
        <X className='size-4' />
      </button>
    </div>
  );
}

function CountBadge({ count }: { count: number }) {
  const [bump, setBump] = useState(false);
  const prev = useRef(count);
  useEffect(() => {
    if (count > prev.current) {
      setBump(true);
      const id = setTimeout(() => setBump(false), 400);
      prev.current = count;
      return () => clearTimeout(id);
    }
    prev.current = count;
  }, [count]);
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white ring-2 ring-white',
        bump && 'animate-bump'
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

const iconBtn =
  'relative flex size-11 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900';

function AccountMenu() {
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  useClickOutside(ref, () => setOpen(false), open);
  useEffect(() => setOpen(false), [location.pathname]);

  if (status !== 'authenticated' || !user) {
    return (
      <Link
        to='/login'
        state={{ from: location.pathname + location.search }}
        className={cn(iconBtn, 'w-auto gap-2 px-3 max-sm:hidden')}
      >
        <UserCircle2 className='size-5.5' />
        <span className='text-sm font-semibold max-lg:hidden'>{t('Sign in')}</span>
      </Link>
    );
  }

  const item =
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900';
  return (
    <div ref={ref} className='relative max-sm:hidden'>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(iconBtn, 'w-auto gap-2 px-2')}
        aria-expanded={open}
        aria-haspopup='menu'
      >
        <span className='flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-violet-600 text-xs font-bold text-white'>
          {user.firstName[0]}
          {user.lastName[0]}
        </span>
        <span className='text-sm font-semibold max-lg:hidden'>
          {user.firstName}
        </span>
      </button>
      {open && (
        <div
          role='menu'
          className='absolute right-0 top-full z-50 mt-2 w-60 animate-scale-in rounded-2xl border border-slate-200 bg-white p-2 shadow-pop'
        >
          <div className='border-b border-slate-100 px-3 pb-3 pt-1'>
            <p className='text-sm font-semibold text-slate-900'>
              {user.firstName} {user.lastName}
            </p>
            <p className='truncate text-xs text-slate-500'>{user.email}</p>
          </div>
          <div className='pt-2'>
            <Link role='menuitem' to='/account' className={item}>
              <User className='size-4' /> {t('My account')}
            </Link>
            <Link role='menuitem' to='/account/orders' className={item}>
              <Package className='size-4' /> {t('Orders')}
            </Link>
            <Link role='menuitem' to='/wishlist' className={item}>
              <Heart className='size-4' /> {t('Wishlist')}
            </Link>
            {user.role === 'ADMIN' && (
              <Link role='menuitem' to='/admin' className={item}>
                <LayoutDashboard className='size-4' /> {t('Admin dashboard')}
              </Link>
            )}
            <button
              role='menuitem'
              className={cn(
                item,
                'w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700'
              )}
              onClick={() =>
                logout.mutate(undefined, { onSettled: () => navigate('/') })
              }
            >
              <LogOut className='size-4' /> {t('Sign out')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Navbar() {
  const { count: cartCount } = useCart();
  const { count: wishlistCount } = useToggleWishlist();
  const openCart = useUiStore((s) => s.openCart);
  const setMobileMenu = useUiStore((s) => s.setMobileMenu);
  const [scrolled, setScrolled] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => setMobileSearch(false), [location.pathname, location.search]);

  return (
    <>
      <AnnouncementBar />
      <header
        className={cn(
          'sticky top-0 z-50 bg-white/90 backdrop-blur-md transition-shadow duration-300',
          scrolled
            ? 'shadow-[0_1px_0_rgb(226_232_240),0_8px_24px_-12px_rgb(15_23_42/0.15)]'
            : 'border-b border-slate-100'
        )}
      >
        <div className='container-page flex h-16 items-center gap-3 lg:h-18 lg:gap-8'>
          <button
            className={cn(iconBtn, '-ml-2 lg:hidden')}
            onClick={() => setMobileMenu(true)}
            aria-label={t('Open menu')}
          >
            <Menu className='size-5.5' />
          </button>
          <Logo className='shrink-0' />
          <SearchAutocomplete className='hidden max-w-2xl flex-1 md:block' />
          <div className='ml-auto flex items-center gap-0.5 sm:gap-1'>
            <button
              className={cn(iconBtn, 'md:hidden')}
              onClick={() => setMobileSearch((s) => !s)}
              aria-label={t('Search')}
              aria-expanded={mobileSearch}
            >
              <Search className='size-5.5' />
            </button>
            <LanguageSwitch className='mr-1 max-md:hidden' />
            <AccountMenu />
            <Link
              to='/wishlist'
              className={iconBtn}
              aria-label={t('Wishlist ({wishlistCount} items)', { wishlistCount })}
            >
              <Heart className='size-5.5' />
              <CountBadge count={wishlistCount} />
            </Link>
            <button
              onClick={openCart}
              className={iconBtn}
              aria-label={t('Shopping cart ({cartCount} items)', { cartCount })}
            >
              <ShoppingBag className='size-5.5' />
              <CountBadge count={cartCount} />
            </button>
          </div>
        </div>

        {mobileSearch && (
          <div className='container-page animate-fade-in pb-3 md:hidden'>
            <SearchAutocomplete autoFocus />
          </div>
        )}

        <nav
          aria-label={t('Primary')}
          className='relative hidden border-t border-slate-100 lg:block'
        >
          <div className='container-page flex items-center gap-1'>
            {MAIN_NAV.slice(0, 2).map((item) => (
              <DesktopLink key={item.to} to={item.to} label={item.label} />
            ))}
            <MegaMenu />
            {MAIN_NAV.slice(2).map((item) => (
              <DesktopLink
                key={item.to}
                to={item.to}
                label={item.label}
                highlight={item.to === '/deals'}
              />
            ))}
          </div>
        </nav>
      </header>
    </>
  );
}

function DesktopLink({
  to,
  label,
  highlight,
}: {
  to: string;
  label: string;
  highlight?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(
          'relative flex h-12 items-center px-3 text-sm font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-brand-600 after:transition-transform hover:after:scale-x-100',
          isActive
            ? 'text-slate-900 after:scale-x-100'
            : highlight
              ? 'text-rose-600 hover:text-rose-700'
              : 'text-slate-700 hover:text-slate-900'
        )
      }
    >
      {label}
    </NavLink>
  );
}
