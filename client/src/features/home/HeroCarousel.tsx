import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { buttonClasses } from '@/components/ui';
import { useMediaQuery } from '@/hooks';
import { cn } from '@/lib/cn';
import { locale, t } from '@/lib/i18n';

interface Slide {
  image: string;
  eyebrow: string;
  title: string;
  text: string;
  cta: { label: string; to: string };
  secondary: { label: string; to: string };
  accent: string;
}

const SLIDES: Slide[] = [
  {
    image: '/images/banners/hero-1.svg',
    eyebrow: t('New season tech'),
    title: t('Technology that feels effortless'),
    text: t('Flagship phones, ultralight laptops and immersive audio — thoughtfully selected and ready to ship.'),
    cta: { label: t('Shop electronics'), to: '/category/electronics' },
    secondary: { label: t('See today’s deals'), to: '/deals' },
    accent: 'text-indigo-200',
  },
  {
    image: '/images/banners/hero-2.svg',
    eyebrow: t('The wardrobe edit'),
    title: t('Everyday style, elevated'),
    text: t('Considered tailoring, soft-touch basics and footwear made to move with you from desk to weekend.'),
    cta: { label: t('Shop fashion'), to: '/category/fashion' },
    secondary: { label: t('New arrivals'), to: '/new-arrivals' },
    accent: 'text-amber-200',
  },
  {
    image: '/images/banners/hero-3.svg',
    eyebrow: t('Home & living'),
    title: t('Make home your favorite place'),
    text: t('Warm lighting, natural textures and kitchen essentials that turn routines into rituals.'),
    cta: { label: t('Shop home'), to: '/category/home-living' },
    secondary: { label: t('Browse all'), to: '/shop' },
    accent: 'text-emerald-200',
  },
];

const INTERVAL = 6000;

export function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const paused = hovered || focused || userPaused || reducedMotion;

  const go = useCallback((next: number) => setIndex((next + SLIDES.length) % SLIDES.length), []);

  useEffect(() => {
    if (paused) return;
    const id = window.setTimeout(() => go(index + 1), INTERVAL);
    return () => window.clearTimeout(id);
  }, [index, paused, go]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(index + 1);
    else if (e.key === 'ArrowLeft') go(index - 1);
  };

  const arrow =
    'flex size-11 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md transition-all hover:bg-white/30 hover:scale-105';

  return (
    <section
      className="container-page pt-4 sm:pt-6"
      aria-roledescription="carousel"
      aria-label={t('Featured collections')}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocused(false)}
    >
      <div className="relative isolate h-[440px] overflow-hidden rounded-3xl bg-slate-900 sm:h-[480px] lg:h-[560px]">
        {SLIDES.map((slide, i) => {
          const active = i === index;
          return (
            <div
              key={slide.image}
              role="group"
              aria-roledescription="slide"
              aria-label={t('{i} of {slides}: {title}', { i: i + 1, slides: SLIDES.length, title: slide.title })}
              aria-hidden={!active}
              inert={!active}
              className={cn('absolute inset-0 transition-opacity duration-700 ease-out', active ? 'z-10 opacity-100' : 'z-0 opacity-0')}
            >
              <img
                src={slide.image}
                alt=""
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : 'auto'}
                className={cn(
                  'absolute inset-0 size-full object-cover object-[70%_center] transition-transform duration-[7000ms] ease-out',
                  active && !reducedMotion ? 'scale-105' : 'scale-100',
                )}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/45 to-transparent sm:via-slate-950/30" />
              <div className="relative flex h-full items-center px-6 pb-16 sm:px-12 lg:px-16">
                <div className={cn('max-w-xl text-white lg:max-w-2xl', active && 'animate-fade-up')}>
                  <p className={cn('text-xs font-bold uppercase tracking-[0.2em]', slide.accent)}>{slide.eyebrow}</p>
                  {/* Georgian words are longer, so they need a smaller size to fit. */}
                  <h2 className={cn('mt-4 font-bold tracking-tight', locale === 'ka' ? 'text-[1.6rem] leading-[1.15] sm:text-4xl lg:text-5xl' : 'text-4xl leading-[1.05] sm:text-5xl lg:text-6xl')}>
                    {slide.title}
                  </h2>
                  <p className="mt-5 max-w-md text-base text-white/80 sm:text-lg">{slide.text}</p>
                  <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
                    <Link to={slide.cta.to} className={buttonClasses('primary', 'lg', 'bg-white text-slate-900 shadow-lg hover:bg-brand-50 hover:text-brand-700')}>
                      {slide.cta.label} <ArrowRight className="size-4" />
                    </Link>
                    <Link
                      to={slide.secondary.to}
                      className={buttonClasses('ghost', 'lg', 'text-white ring-1 ring-white/30 hover:bg-white/10 hover:text-white max-sm:hidden')}
                    >
                      {slide.secondary.label}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-6 pb-6 sm:px-12 lg:px-16">
          <div className="flex items-center gap-2">
            {SLIDES.map((s, i) => (
              <button
                key={s.image}
                type="button"
                onClick={() => go(i)}
                aria-label={t('Go to slide {i}', { i: i + 1 })}
                aria-current={i === index ? 'true' : undefined}
                className="group relative h-2 overflow-hidden rounded-full bg-white/30 transition-all duration-300"
                style={{ width: i === index ? 40 : 10 }}
              >
                {i === index && (
                  <span
                    key={`${index}-${paused}`}
                    className={cn('absolute inset-y-0 left-0 rounded-full bg-white', paused && 'w-full')}
                    style={paused ? undefined : { animation: `hero-progress ${INTERVAL}ms linear forwards` }}
                  />
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? t('Resume auto-play') : t('Pause auto-play')}
              className="ml-2 flex size-8 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
            >
              {userPaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            </button>
          </div>
          <div className="flex gap-2 max-sm:hidden">
            <button type="button" className={arrow} onClick={() => go(index - 1)} aria-label={t('Previous slide')}>
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" className={arrow} onClick={() => go(index + 1)} aria-label={t('Next slide')}>
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
        <style>{'@keyframes hero-progress { from { width: 0% } to { width: 100% } }'}</style>
      </div>
    </section>
  );
}
