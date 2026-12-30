import { ChevronDown, Heart, LogIn, LogOut, Package, Shield, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import type { Category } from '@shop/shared';
import { Drawer } from '@/components/ui';
import { useLogout } from '@/features/auth/hooks';
import { useCategories } from '@/features/catalog/hooks';
import { cn } from '@/lib/cn';
import { MAIN_NAV } from '@/lib/constants';
import { t, tx } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { LanguageSwitch } from './LanguageSwitch';
import { Logo } from './Logo';
import { SearchAutocomplete } from './SearchAutocomplete';

function CategoryNode({ category, depth = 0 }: { category: Category; depth?: number }) {
  const [open, setOpen] = useState(false);
  const hasChildren = category.children.length > 0;
  return (
    <li>
      <div className={cn('flex items-center', depth > 0 && 'pl-4')}>
        <Link
          to={`/category/${category.slug}`}
          className={cn('flex flex-1 items-center gap-3 py-2.5 text-sm', depth === 0 ? 'font-semibold text-slate-900' : 'text-slate-600')}
        >
          {depth === 0 && category.image && <img src={category.image} alt="" className="size-8 rounded-lg bg-slate-100 object-cover" />}
          {category.name}
        </Link>
        {hasChildren && (
          <button
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? t('Collapse {name}', { name: category.name }) : t('Expand {name}', { name: category.name })}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} />
          </button>
        )}
      </div>
      {hasChildren && open && (
        <ul className="animate-fade-in border-l border-slate-200 pl-2">
          <li className="pl-4">
            <Link to={`/category/${category.slug}`} className="block py-2 text-sm font-medium text-brand-600">
              {t('View all {name}', { name: category.name })}
            </Link>
          </li>
          {category.children.map((c) => (
            <CategoryNode key={c.id} category={c} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function MobileMenu() {
  const open = useUiStore((s) => s.mobileMenuOpen);
  const setOpen = useUiStore((s) => s.setMobileMenu);
  const { data: categories } = useCategories();
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [location.pathname, location.search, setOpen]);

  const close = () => setOpen(false);

  return (
    <Drawer open={open} onClose={close} side="left" title={<Logo />} className="max-w-sm">
      <div className="space-y-6 p-5">
        <LanguageSwitch />
        <SearchAutocomplete onNavigate={close} />

        <nav aria-label={t('Mobile primary')}>
          <ul className="grid grid-cols-2 gap-2">
            {MAIN_NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn('block rounded-xl px-3 py-2.5 text-sm font-medium', isActive ? 'bg-brand-50 text-brand-700' : 'bg-slate-50 text-slate-700')
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t('Shop by category')}</p>
          <ul className="divide-y divide-slate-100">{categories?.map((c) => <CategoryNode key={c.id} category={c} />)}</ul>
        </div>

        <div className="space-y-1 border-t border-slate-100 pt-4">
          {user ? (
            <>
              <p className="px-1 pb-2 text-sm text-slate-500">
                {tx('Signed in as {span}', { span: <span className="font-semibold text-slate-900">{user.firstName}</span> })}
              </p>
              <Link to="/account" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <User className="size-4" /> {t('My account')}
              </Link>
              <Link to="/account/orders" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Package className="size-4" /> {t('Orders')}
              </Link>
              {user.role === 'ADMIN' && (
                <Link to="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  <Shield className="size-4" /> {t('Admin dashboard')}
                </Link>
              )}
              <button
                onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/') })}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="size-4" /> {t('Sign out')}
              </button>
            </>
          ) : (
            <Link to="/login" className="flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">
              <LogIn className="size-4" /> {t('Sign in or create account')}
            </Link>
          )}
          <Link to="/wishlist" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Heart className="size-4" /> {t('Wishlist')}
          </Link>
        </div>
      </div>
    </Drawer>
  );
}
