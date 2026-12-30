import { RotateCcw, Truck } from 'lucide-react';
import { Link } from 'react-router';
import { FREE_SHIPPING_THRESHOLD, RETURN_POLICY_DAYS, type ProductDetail } from '@shop/shared';
import { Tabs } from '@/components/ui';
import { ReviewsSection } from '@/features/reviews/ReviewsSection';
import { formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { deliveryEstimates } from './delivery';

export type ProductTabId = 'description' | 'specs' | 'reviews' | 'shipping';

function Description({ text }: { text: string }) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div className="prose-shop max-w-3xl text-[15px] leading-7 text-slate-600">
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}

function Specs({ specs }: { specs: ProductDetail['specs'] }) {
  if (!specs.length) return <p className="text-sm text-slate-500">{t('No specifications available for this product.')}</p>;
  return (
    <div className="max-w-3xl overflow-hidden rounded-2xl border border-slate-200">
      <table className="w-full text-sm">
        <caption className="sr-only">{t('Product specifications')}</caption>
        <tbody>
          {specs.map((s, i) => (
            <tr key={`${s.key}-${i}`} className="odd:bg-slate-50 even:bg-white">
              <th scope="row" className="w-2/5 px-5 py-3.5 text-left font-medium text-slate-500">
                {s.key}
              </th>
              <td className="px-5 py-3.5 text-slate-900">{s.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ShippingReturns() {
  const methods = deliveryEstimates();
  return (
    <div className="grid max-w-4xl gap-8 md:grid-cols-2">
      <div>
        <h3 className="flex items-center gap-2 font-semibold text-slate-900">
          <Truck className="size-5 text-brand-600" /> {t('Shipping')}
        </h3>
        <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {methods.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-slate-900">{m.label}</p>
                <p className="text-xs text-slate-500">
                  {t('{description} · est. {window}', { description: m.description, window: m.window })}
                </p>
              </div>
              <span className="font-semibold text-slate-700">{formatPrice(m.price)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-600">
          {tx('Standard delivery is {strong} on orders over {freeShippingThreshold}. Orders placed before 2pm on business days ship the same day.', { strong: <strong>{t('free')}</strong>, freeShippingThreshold: formatPrice(FREE_SHIPPING_THRESHOLD) })}
        </p>
      </div>
      <div>
        <h3 className="flex items-center gap-2 font-semibold text-slate-900">
          <RotateCcw className="size-5 text-brand-600" /> {t('Returns & exchanges')}
        </h3>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-600 marker:text-slate-300">
          <li>{t('Free returns within {returnPolicyDays} days of delivery.', { returnPolicyDays: RETURN_POLICY_DAYS })}</li>
          <li>{t('Items must be unused, with original tags and packaging.')}</li>
          <li>{t('Refunds are issued to your original payment method within 5–7 business days.')}</li>
          <li>{t('Exchanges for a different size or color are always free.')}</li>
        </ul>
        <Link to="/about#returns" className="mt-4 inline-block text-sm font-semibold text-brand-600 hover:underline">
          {t('Read the full return policy')}
        </Link>
      </div>
    </div>
  );
}

export function ProductDetailsTabs({ product, activeTab, tabsKey }: { product: ProductDetail; activeTab: ProductTabId; tabsKey: number }) {
  return (
    <Tabs
      key={tabsKey}
      defaultTab={activeTab}
      items={[
        { id: 'description', label: t('Description'), content: <Description text={product.description} /> },
        { id: 'specs', label: t('Specifications'), content: <Specs specs={product.specs} /> },
        {
          id: 'reviews',
          label: (
            <span className="flex items-center gap-2">
              {tx('Reviews{span}', { span: <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{product.reviewCount}</span> })}
            </span>
          ),
          content: <ReviewsSection product={product} />,
        },
        { id: 'shipping', label: t('Shipping & Returns'), content: <ShippingReturns /> },
      ]}
    />
  );
}
