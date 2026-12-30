import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { newsletterSchema, type NewsletterInput } from '@shop/shared';
import { getErrorMessage } from '@/api/client';
import { miscApi } from '@/api/endpoints';
import { cn } from '@/lib/cn';
import { t, translateMessage } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

export function NewsletterForm({ dark, className }: { dark?: boolean; className?: string }) {
  const [done, setDone] = useState<string | null>(null);
  const { register, handleSubmit, formState, reset } = useForm<NewsletterInput>({ resolver: zodResolver(newsletterSchema) });
  const mutation = useMutation({
    mutationFn: (v: NewsletterInput) => miscApi.subscribe(v.email),
    onSuccess: (res) => {
      setDone(translateMessage(res.message));
      reset();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  if (done) {
    return (
      <p className={cn('flex items-center gap-2 text-sm font-medium', dark ? 'text-emerald-300' : 'text-emerald-700', className)} role="status">
        <CheckCircle2 className="size-5" /> {done}
      </p>
    );
  }

  const error = formState.errors.email?.message;
  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className={className} noValidate>
      <div className={cn('flex gap-2 rounded-2xl p-1.5', dark ? 'bg-white/10 ring-1 ring-white/15' : 'bg-white ring-1 ring-slate-200')}>
        <label htmlFor={dark ? 'nl-dark' : 'nl'} className="sr-only">
          {t('Email address')}
        </label>
        <div className="relative flex-1">
          <Mail className={cn('pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2', dark ? 'text-slate-400' : 'text-slate-400')} />
          <input
            id={dark ? 'nl-dark' : 'nl'}
            type="email"
            placeholder={t('Enter your email')}
            autoComplete="email"
            aria-invalid={!!error}
            {...register('email')}
            className={cn('h-11 w-full rounded-xl bg-transparent pl-9 pr-3 text-sm focus:outline-none', dark ? 'text-white placeholder:text-slate-400' : 'text-slate-900 placeholder:text-slate-400')}
          />
        </div>
        <button
          type="submit"
          disabled={mutation.isPending}
          className={cn('h-11 shrink-0 rounded-xl px-5 text-sm font-semibold transition-colors disabled:opacity-60', dark ? 'bg-white text-slate-900 hover:bg-brand-50' : 'bg-slate-900 text-white hover:bg-brand-600')}
        >
          {mutation.isPending ? t('Subscribing…') : t('Subscribe')}
        </button>
      </div>
      {error && <p className={cn('mt-2 text-xs font-medium', dark ? 'text-rose-300' : 'text-rose-600')}>{error}</p>}
    </form>
  );
}
