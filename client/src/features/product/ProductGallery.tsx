import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import type { ProductImage as ProductImageData } from '@shop/shared';
import { Badge } from '@/components/ui';
import { useFocusTrap, useLockBodyScroll, useMediaQuery } from '@/hooks';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';

const FALLBACK = '/images/banners/no-results.svg';
const onImgError = (e: SyntheticEvent<HTMLImageElement>) => {
  if (!e.currentTarget.src.endsWith(FALLBACK)) e.currentTarget.src = FALLBACK;
};

interface GalleryProps {
  images: ProductImageData[];
  name: string;
  discountPercent: number;
  isNew: boolean;
}

function ZoomImage({ src, alt, onOpen }: { src: string; alt: string; onOpen: () => void }) {
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const canHover = useMediaQuery('(hover: hover) and (pointer: fine)');

  const onMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (!canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
  };

  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseMove={onMove}
      onMouseLeave={() => setZoom(null)}
      aria-label={t('Open full-screen view of {alt}', { alt })}
      className={cn('relative block size-full overflow-hidden', zoom ? 'cursor-zoom-in' : 'cursor-pointer')}
    >
      <img
        src={src}
        alt={alt}
        onError={onImgError}
        draggable={false}
        className="size-full object-cover transition-transform duration-200 ease-out will-change-transform"
        style={zoom ? { transform: 'scale(2.1)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
      />
    </button>
  );
}

function Lightbox({ images, name, index, onIndex, onClose }: { images: ProductImageData[]; name: string; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLockBodyScroll(true);
  useFocusTrap(ref, true);
  const count = images.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onIndex((index + 1) % count);
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, onIndex, onClose]);

  const image = images[index];
  const nav = 'absolute top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 backdrop-blur hover:bg-white/20';

  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label={t('{value} images', { value: name })} className="fixed inset-0 z-[80] flex animate-fade-in flex-col bg-slate-950/95">
      <div className="flex h-16 shrink-0 items-center justify-between px-5 text-white">
        <p className="text-sm text-white/70">
          {index + 1} / {count}
        </p>
        <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label={t('Close full-screen view')}>
          <X className="size-6" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20">
        <img key={image.id} src={image.url} alt={image.alt ?? name} onError={onImgError} className="max-h-full max-w-full animate-scale-in rounded-2xl object-contain" />
        {count > 1 && (
          <>
            <button type="button" className={cn(nav, 'left-4')} onClick={() => onIndex((index - 1 + count) % count)} aria-label={t('Previous image')}>
              <ChevronLeft className="size-6" />
            </button>
            <button type="button" className={cn(nav, 'right-4')} onClick={() => onIndex((index + 1) % count)} aria-label={t('Next image')}>
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="flex shrink-0 justify-center gap-2 p-5">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => onIndex(i)}
              aria-label={t('Show image {i}', { i: i + 1 })}
              aria-current={i === index ? 'true' : undefined}
              className={cn('size-16 overflow-hidden rounded-xl ring-2 transition-all', i === index ? 'ring-white' : 'opacity-50 ring-transparent hover:opacity-100')}
            >
              <img src={img.url} alt="" onError={onImgError} className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}

export function ProductGallery({ images, name, discountPercent, isNew }: GalleryProps) {
  const list = images.length ? images : [{ id: 'fallback', url: FALLBACK, alt: name }];
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const count = list.length;

  const go = (next: number) => {
    const i = (next + count) % count;
    setIndex(i);
    const strip = stripRef.current;
    if (strip && strip.offsetParent !== null) strip.scrollTo({ left: i * strip.clientWidth, behavior: 'smooth' });
  };

  const onStripScroll = () => {
    const strip = stripRef.current;
    if (!strip) return;
    const i = Math.round(strip.scrollLeft / strip.clientWidth);
    if (i !== index && i >= 0 && i < count) setIndex(i);
  };

  const badges = (
    <div className="pointer-events-none absolute left-4 top-4 z-10 flex flex-col items-start gap-1.5">
      {discountPercent > 0 && <Badge tone="sale">−{discountPercent}%</Badge>}
      {isNew && <Badge tone="dark">{t('New')}</Badge>}
    </div>
  );

  const arrow =
    'absolute top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-card ring-1 ring-slate-200 opacity-0 transition-all group-hover:opacity-100 focus-visible:opacity-100 hover:scale-105';

  return (
    <div className="flex flex-col-reverse gap-4 lg:flex-row">
      {count > 1 && (
        <div className="scrollbar-none hidden gap-3 lg:flex lg:max-h-[600px] lg:w-20 lg:shrink-0 lg:flex-col lg:overflow-y-auto" role="tablist" aria-label={t('Product images')}>
          {list.map((img, i) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={t('Show image {i}', { i: i + 1 })}
              onClick={() => go(i)}
              onMouseEnter={() => setIndex(i)}
              className={cn(
                'aspect-square w-20 shrink-0 overflow-hidden rounded-xl bg-slate-50 ring-2 ring-offset-2 transition-all',
                i === index ? 'ring-slate-900' : 'ring-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={img.url} alt="" onError={onImgError} className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="min-w-0 flex-1">
        {/* Desktop: zoomable main image */}
        <div className="group relative hidden aspect-square overflow-hidden rounded-3xl bg-slate-50 ring-1 ring-slate-100 lg:block">
          {badges}
          <ZoomImage key={list[index].id} src={list[index].url} alt={list[index].alt ?? name} onOpen={() => setLightbox(true)} />
          {count > 1 && (
            <>
              <button type="button" className={cn(arrow, 'left-4')} onClick={() => go(index - 1)} aria-label={t('Previous image')}>
                <ChevronLeft className="size-5" />
              </button>
              <button type="button" className={cn(arrow, 'right-4')} onClick={() => go(index + 1)} aria-label={t('Next image')}>
                <ChevronRight className="size-5" />
              </button>
            </>
          )}
          <span className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 opacity-0 shadow-sm ring-1 ring-slate-200 transition-opacity group-hover:opacity-100">
            <Expand className="size-3.5" /> {t('Hover to zoom · click to expand')}
          </span>
        </div>

        {/* Mobile/tablet: swipeable scroll-snap strip */}
        <div className="relative lg:hidden">
          {badges}
          <div
            ref={stripRef}
            onScroll={onStripScroll}
            className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto rounded-3xl bg-slate-50 ring-1 ring-slate-100"
            aria-label={t('Product images')}
          >
            {list.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => {
                  setIndex(i);
                  setLightbox(true);
                }}
                className="aspect-square w-full shrink-0 snap-center"
                aria-label={t('Open image {i} of {count} full-screen', { i: i + 1, count })}
              >
                <img src={img.url} alt={img.alt ?? name} loading={i === 0 ? 'eager' : 'lazy'} onError={onImgError} className="size-full object-cover" />
              </button>
            ))}
          </div>
          {count > 1 && (
            <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
              {list.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={t('Show image {i}', { i: i + 1 })}
                  className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-6 bg-slate-900' : 'w-1.5 bg-slate-900/25')}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {lightbox && <Lightbox images={list} name={name} index={index} onIndex={go} onClose={() => setLightbox(false)} />}
    </div>
  );
}
