import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { reviewSchema, type ReviewInput } from '@shop/shared';
import { getErrorMessage, getErrorStatus, getFieldErrors } from '@/api/client';
import { Button, Input, RatingInput, Textarea } from '@/components/ui';
import { t, tx } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';
import { useCreateReview } from './hooks';

export function ReviewForm({ slug, onDone, onCancel }: { slug: string; onDone: () => void; onCancel: () => void }) {
  const create = useCreateReview(slug);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ReviewInput>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 0, title: '', comment: '' },
  });

  const onSubmit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: () => {
        toast.success(t('Thanks for your review!'), { description: t('It’s now live on the product page.') });
        reset();
        onDone();
      },
      onError: (error) => {
        const status = getErrorStatus(error);
        if (status === 409) {
          setAlreadyReviewed(true);
          return;
        }
        const fields = getFieldErrors(error);
        if (fields) {
          for (const [field, messages] of Object.entries(fields)) {
            if (field === 'rating' || field === 'title' || field === 'comment') setError(field, { message: messages[0] });
          }
          return;
        }
        toast.error(getErrorMessage(error));
      },
    }),
  );

  if (alreadyReviewed) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
        <AlertCircle className="mt-0.5 size-5 shrink-0" />
        <div>
          <p className="font-semibold">{t('You’ve already reviewed this product')}</p>
          <p className="mt-1">{t('Each customer can leave one review per product. Thanks for sharing your thoughts!')}</p>
          <Button variant="link" size="sm" className="mt-2 text-amber-800" onClick={onCancel}>
            {t('Close')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="animate-fade-up space-y-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6">
      <h3 className="text-lg font-semibold text-slate-900">{t('Write a review')}</h3>
      <div>
        <p className="mb-1.5 text-sm font-medium text-slate-700">
          {tx('Your rating{span}', { span: <span className="ml-0.5 text-rose-500">*</span> })}
        </p>
        <Controller
          control={control}
          name="rating"
          render={({ field }) => <RatingInput value={field.value} onChange={field.onChange} error={errors.rating?.message} />}
        />
      </div>
      <Input label={t('Title')} required placeholder={t('Sum it up in a few words')} maxLength={100} error={errors.title?.message} {...register('title')} />
      <Textarea
        label={t('Review')}
        required
        rows={5}
        maxLength={2000}
        placeholder={t('What did you like or dislike? How did you use it?')}
        error={errors.comment?.message}
        {...register('comment')}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={create.isPending}>
          {t('Submit review')}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={create.isPending}>
          {t('Cancel')}
        </Button>
      </div>
    </form>
  );
}
