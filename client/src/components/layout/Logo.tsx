import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <Link to="/" className={cn('group flex items-center gap-2.5', className)} aria-label="Lumen Market home">
      <span className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-md shadow-brand-600/30 transition-transform group-hover:rotate-[-6deg]">
        <svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8h12l-1 12H7L6 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      </span>
      <span className={cn('text-xl font-extrabold tracking-tight', inverted ? 'text-white' : 'text-slate-900')}>
        Lumen<span className="text-brand-600">.</span>
      </span>
    </Link>
  );
}
