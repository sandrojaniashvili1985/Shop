import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProductSummary } from '@shop/shared';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import { ProductCard, ProductCardSkeleton } from './ProductCard';

/** Horizontally scrollable, snap-aligned row with arrow controls on desktop. */
export function Carousel({ children, className, itemClassName, ariaLabel }: { children: ReactNode[]; className?: string; itemClassName?: string; ariaLabel?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };

  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [children.length]);

  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' });

  const arrow =
    'absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-slate-800 shadow-card ring-1 ring-slate-200 transition-all hover:scale-105 hover:shadow-card-hover disabled:pointer-events-none disabled:opacity-0 md:flex';

  return (
    <div className={cn('relative', className)} role="region" aria-roledescription="carousel" aria-label={ariaLabel}>
      <button className={cn(arrow, '-left-5')} onClick={() => scroll(-1)} disabled={edges.start} aria-label={t('Scroll left')}>
        <ChevronLeft className="size-5" />
      </button>
      <div ref={ref} onScroll={update} className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 sm:gap-6">
        {children.map((child, i) => (
          <div key={i} className={cn('w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23%]', itemClassName)}>
            {child}
          </div>
        ))}
      </div>
      <button className={cn(arrow, '-right-5')} onClick={() => scroll(1)} disabled={edges.end} aria-label={t('Scroll right')}>
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}

export function ProductCarousel({ products, loading, ariaLabel }: { products?: ProductSummary[]; loading?: boolean; ariaLabel?: string }) {
  const items = loading || !products
    ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)
    : products.map((p) => <ProductCard key={p.id} product={p} />);
  return <Carousel ariaLabel={ariaLabel}>{items}</Carousel>;
}
