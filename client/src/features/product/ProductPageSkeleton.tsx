import { Skeleton } from '@/components/ui';
import { t } from '@/lib/i18n';

export function ProductPageSkeleton() {
  return (
    <div className="container-page py-8" aria-busy="true" aria-label={t('Loading product')}>
      <Skeleton className="h-4 w-72 max-w-full" />
      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="flex flex-col-reverse gap-4 lg:flex-row">
          <div className="hidden gap-3 lg:flex lg:flex-col">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="size-20 rounded-xl" />
            ))}
          </div>
          <Skeleton className="aspect-square flex-1 rounded-3xl" />
        </div>
        <div>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-10 w-4/5" />
          <Skeleton className="mt-3 h-4 w-40" />
          <Skeleton className="mt-8 h-9 w-36" />
          <Skeleton className="mt-4 h-4 w-24" />
          <Skeleton className="mt-6 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-11/12" />
          <div className="mt-10 flex gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="size-11 rounded-full" />
            ))}
          </div>
          <div className="mt-8 flex gap-3">
            <Skeleton className="h-11 w-32 rounded-xl" />
            <Skeleton className="h-11 flex-1 rounded-xl" />
          </div>
          <Skeleton className="mt-3 h-11 w-full rounded-xl" />
          <Skeleton className="mt-8 h-56 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
