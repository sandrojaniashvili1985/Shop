import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { dateFormat, formatCompact, formatNumber, formatPrice, pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';

export interface SalesPoint {
  date: string;
  revenue: number;
  orders: number;
}

const MARGIN = { top: 16, right: 12, bottom: 30, left: 52 };
const ORDERS_BAND = 0.32;

const formatChartDay = dateFormat({ month: 'short', day: 'numeric', timeZone: 'UTC' });
const formatLongDay = dateFormat({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function parseDay(date: string) {
  return new Date(date.length === 10 ? `${date}T00:00:00Z` : date);
}

function niceMax(value: number) {
  if (value <= 0) return 100;
  const exp = 10 ** Math.floor(Math.log10(value));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

/** Monotone cubic interpolation (Fritsch–Carlson) so the curve never overshoots below zero. */
function monotonePath(points: [number, number][]) {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M${points[0][0]},${points[0][1]}`;
  const dx: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1][0] - points[i][0]);
    slopes.push((points[i + 1][1] - points[i][1]) / dx[i]);
  }
  const t: number[] = [slopes[0]];
  for (let i = 1; i < n - 1; i++) t.push(slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2);
  t.push(slopes[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / slopes[i];
    const b = t[i + 1] / slopes[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      t[i] = tau * a * slopes[i];
      t[i + 1] = tau * b * slopes[i];
    }
  }
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const h = dx[i] / 3;
    d += ` C${x0 + h},${y0 + t[i] * h} ${x1 - h},${y1 - t[i + 1] * h} ${x1},${y1}`;
  }
  return d;
}

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    setWidth(node.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function SalesChart({ data, height = 300 }: { data: SalesPoint[]; height?: number }) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = `sales-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const n = data.length;
  const plotW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotH = height - MARGIN.top - MARGIN.bottom;
  const baseline = MARGIN.top + plotH;
  const band = n ? plotW / n : 0;
  const maxRevenue = niceMax(Math.max(0, ...data.map((d) => d.revenue)));
  const maxOrders = Math.max(1, ...data.map((d) => d.orders));
  const x = (i: number) => MARGIN.left + (i + 0.5) * band;
  const y = (revenue: number) => MARGIN.top + plotH - (revenue / maxRevenue) * plotH;
  const barH = (orders: number) => (orders / maxOrders) * plotH * ORDERS_BAND;

  const points = data.map((d, i) => [x(i), y(d.revenue)] as [number, number]);
  const line = monotonePath(points);
  const area = n ? `${line} L${x(n - 1)},${baseline} L${x(0)},${baseline} Z` : '';
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxRevenue);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));
  const barWidth = Math.max(2, Math.min(18, band * 0.55));

  const totalRevenue = data.reduce((s, d) => s + d.revenue, 0);
  const totalOrders = data.reduce((s, d) => s + d.orders, 0);

  const onPointerMove = (e: PointerEvent<SVGRectElement>) => {
    if (!n) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const index = Math.floor((e.clientX - rect.left) / band);
    setActive(Math.min(n - 1, Math.max(0, index)));
  };

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!n) return;
    const current = active ?? n - 1;
    const moves: Record<string, number> = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: n - 1 };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setActive(Math.min(n - 1, Math.max(0, moves[e.key])));
  };

  const point = active !== null ? data[active] : null;
  const tooltipLeft = active !== null ? x(active) : 0;
  const tooltipShift = tooltipLeft < 100 ? '0%' : tooltipLeft > width - 100 ? '-100%' : '-50%';

  return (
    <div ref={containerRef} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-label={t('Sales chart: {totalRevenue} revenue from {count} over {count2}. Use arrow keys to inspect days.', { totalRevenue: formatPrice(totalRevenue), count: pluralize(totalOrders, 'order'), count2: pluralize(n, 'day') })}
          onKeyDown={onKeyDown}
          onFocus={() => setActive((a) => a ?? (n ? n - 1 : null))}
          onBlur={() => setActive(null)}
          className="overflow-visible rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={MARGIN.left + plotW} y1={y(tick)} y2={y(tick)} stroke="#e2e8f0" strokeDasharray={tick === 0 ? undefined : '3 4'} />
              <text x={MARGIN.left - 10} y={y(tick)} textAnchor="end" dominantBaseline="middle" className="fill-slate-400 text-[11px] tabular-nums">
                {formatCompact(tick)} ₾
              </text>
            </g>
          ))}

          {data.map((d, i) => (
            <rect
              key={`bar-${d.date}`}
              x={x(i) - barWidth / 2}
              y={baseline - barH(d.orders)}
              width={barWidth}
              height={barH(d.orders)}
              rx={Math.min(3, barWidth / 2)}
              className={active === i ? 'fill-sky-400' : 'fill-sky-200'}
            />
          ))}

          {n > 0 && (
            <>
              <path d={area} fill={`url(#${gradientId})`} />
              <path d={line} fill="none" stroke="#4f46e5" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
            </>
          )}

          {data.map((d, i) =>
            i % labelEvery === 0 ? (
              <text key={`lbl-${d.date}`} x={x(i)} y={baseline + 18} textAnchor="middle" className="fill-slate-400 text-[11px]">
                {formatChartDay(parseDay(d.date))}
              </text>
            ) : null,
          )}

          {point && active !== null && (
            <g pointerEvents="none">
              <line x1={x(active)} x2={x(active)} y1={MARGIN.top} y2={baseline} stroke="#94a3b8" strokeDasharray="3 3" />
              <circle cx={x(active)} cy={y(point.revenue)} r={5} fill="#fff" stroke="#4f46e5" strokeWidth={2.5} />
            </g>
          )}

          <rect
            x={MARGIN.left}
            y={MARGIN.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerDown={onPointerMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}

      {totalRevenue === 0 && totalOrders === 0 && width > 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-8 pl-12">
          <p className="rounded-full bg-white/90 px-3 py-1 text-sm text-slate-500 ring-1 ring-slate-200">{t('No sales in this period yet')}</p>
        </div>
      )}

      <div aria-live="polite" className="sr-only">
        {point && t('{date}: {revenue} revenue, {count}', { date: formatLongDay(parseDay(point.date)), revenue: formatPrice(point.revenue), count: pluralize(point.orders, 'order') })}
      </div>

      {point && (
        <div
          className="pointer-events-none absolute top-0 z-10 min-w-40 animate-fade-in rounded-xl bg-slate-900 px-3 py-2.5 text-xs text-white shadow-pop"
          style={{ left: tooltipLeft, transform: `translateX(${tooltipShift})` }}
          aria-hidden
        >
          <p className="font-medium text-slate-300">{formatLongDay(parseDay(point.date))}</p>
          <div className="mt-1.5 flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="size-2 rounded-full bg-brand-400" /> {t('Revenue')}
            </span>
            <span className="font-semibold tabular-nums">{formatPrice(point.revenue)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="size-2 rounded-full bg-sky-300" /> {t('Orders')}
            </span>
            <span className="font-semibold tabular-nums">{formatNumber(point.orders)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChartLegend() {
  return (
    <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-4 rounded-full bg-brand-600" aria-hidden /> {t('Revenue')}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-sky-200" aria-hidden /> {t('Orders')}
      </span>
    </div>
  );
}
