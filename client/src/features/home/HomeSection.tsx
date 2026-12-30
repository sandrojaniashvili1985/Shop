import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SectionHeader } from '@/components/ui';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import { Reveal } from './Reveal';

interface HomeSectionProps {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  viewAll?: { to: string; label?: string };
  className?: string;
  children: ReactNode;
}

export function HomeSection({ id, eyebrow, title, description, viewAll, className, children }: HomeSectionProps) {
  return (
    <section id={id} aria-label={title} className={cn('container-page mt-20 sm:mt-24', className)}>
      <Reveal>
        <SectionHeader
          eyebrow={eyebrow}
          title={title}
          description={description}
          action={
            viewAll && (
              <Link to={viewAll.to} className="group inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-brand-700">
                {viewAll.label ?? t('View all')}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            )
          }
        />
      </Reveal>
      {children}
    </section>
  );
}
