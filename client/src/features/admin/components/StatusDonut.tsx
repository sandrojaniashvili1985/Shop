import { ORDER_STATUSES, type OrderStatus } from '@shop/shared';
import { Link } from 'react-router';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { ORDER_STATUS_META } from './StatusBadge';

const SIZE = 168;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 3;

export function StatusDonut({ counts }: { counts: Record<OrderStatus, number> }) {
  const total = ORDER_STATUSES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const segments = ORDER_STATUSES.filter((s) => counts[s] > 0);
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col">
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90" role="img" aria-label={t('{total} orders by status', { total })}>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="#f1f5f9" strokeWidth={STROKE} />
          {segments.map((status) => {
            const length = (counts[status] / total) * CIRCUMFERENCE;
            const visible = segments.length > 1 ? Math.max(0, length - GAP) : length;
            const dash = `${visible} ${CIRCUMFERENCE - visible}`;
            const circle = (
              <circle
                key={status}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={ORDER_STATUS_META[status].color}
                strokeWidth={STROKE}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                className="transition-all duration-500"
              />
            );
            offset += length;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums text-slate-900">{formatNumber(total)}</span>
          <span className="text-xs font-medium text-slate-500">{t('orders')}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-1">
        {ORDER_STATUSES.map((status) => {
          const count = counts[status] ?? 0;
          const pct = total ? Math.round((count / total) * 100) : 0;
          return (
            <li key={status}>
              <Link
                to={`/admin/orders?status=${status}`}
                className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-slate-50"
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: ORDER_STATUS_META[status].color }} aria-hidden />
                <span className="flex-1 text-slate-600">{ORDER_STATUS_META[status].label}</span>
                <span className="font-semibold tabular-nums text-slate-900">{formatNumber(count)}</span>
                <span className="w-10 text-right text-xs tabular-nums text-slate-400">{pct}%</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
