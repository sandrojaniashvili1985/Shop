import { ChevronDown, ShoppingBag } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import type { CartLine, OrderTotals } from '@shop/shared';
import { ProductImage } from '@/components/product/ProductCard';
import { TotalsTable } from '@/features/account/components';
import { TrustBadges } from '@/features/cart/components/TrustBadges';
import { cn } from '@/lib/cn';
import { formatPrice, pluralize, variantLabel } from '@/lib/format';
import { t } from '@/lib/i18n';

interface SummaryProps {
  lines: CartLine[];
  totals: OrderTotals;
  couponCode?: string | null;
  shippingLabel?: string;
}

export function CheckoutLines({ lines, className }: { lines: CartLine[]; className?: string }) {
  return (
    <ul className={cn('space-y-4', className)}>
      {lines.map((line) => (
        <li key={line.id} className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            <div className="size-16 overflow-hidden rounded-xl bg-slate-50 ring-1 ring-slate-200">
              <ProductImage src={line.product.image} alt={line.product.name} className="size-full object-cover" />
            </div>
            <span className="absolute -right-2 -top-2 flex size-5.5 items-center justify-center rounded-full bg-slate-700 text-[11px] font-bold text-white ring-2 ring-white">
              {line.quantity}
              <span className="sr-only"> × </span>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-medium text-slate-900">{line.product.name}</p>
            {variantLabel(line.variant) && <p className="text-xs text-slate-500">{variantLabel(line.variant)}</p>}
          </div>
          <p className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">{formatPrice(line.product.price * line.quantity)}</p>
        </li>
      ))}
    </ul>
  );
}

function SummaryBody({ lines, totals, couponCode, shippingLabel }: SummaryProps) {
  return (
    <>
      <CheckoutLines lines={lines} className="max-h-[340px] overflow-y-auto py-2 pr-2" />
      <TotalsTable totals={totals} couponCode={couponCode} shippingLabel={shippingLabel} className="mt-5 border-t border-slate-100 pt-5" />
    </>
  );
}

export function CheckoutSummary(props: SummaryProps) {
  const count = props.lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <aside aria-labelledby="checkout-summary-heading" className="hidden lg:sticky lg:top-24 lg:block">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="checkout-summary-heading" className="text-lg font-semibold text-slate-900">
            {t('Order summary')}
          </h2>
          <Link to="/cart" className="text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            {t('Edit cart')}
          </Link>
        </div>
        <p className="mb-2 text-sm text-slate-500">{pluralize(count, 'item')}</p>
        <SummaryBody {...props} />
      </div>
      <TrustBadges compact className="mt-5" />
    </aside>
  );
}

export function MobileCheckoutSummary(props: SummaryProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-brand-700">
          <ShoppingBag className="size-4" aria-hidden />
          {open ? t('Hide order summary') : t('Show order summary')}
          <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
        </span>
        <span className="text-base font-bold text-slate-900 tabular-nums">{formatPrice(props.totals.total)}</span>
      </button>
      <div id={panelId} hidden={!open} className="border-t border-slate-200 px-5 pb-5 pt-3">
        {open && <SummaryBody {...props} />}
      </div>
    </div>
  );
}
