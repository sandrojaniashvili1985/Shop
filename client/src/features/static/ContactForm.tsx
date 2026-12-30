import { CheckCircle2, Send } from 'lucide-react';
import { useState } from 'react';
import { Button, Input, Textarea } from '@/components/ui';
import { t, translateMessage } from '@/lib/i18n';
import { useContactForm } from './useContactForm';

export function ContactForm() {
  const { form, mutation } = useContactForm();
  const [sent, setSent] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = form;

  if (sent) {
    return (
      <div role="status" className="flex animate-scale-in flex-col items-center rounded-3xl border border-emerald-200 bg-emerald-50/60 px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="size-7" />
        </span>
        <h2 className="mt-5 text-xl font-semibold text-slate-900">{t('Message sent!')}</h2>
        <p className="mt-2 max-w-sm text-sm text-slate-600">{t('{sent} We usually reply within one business day.', { sent })}</p>
        <Button variant="outline" className="mt-6" onClick={() => setSent(null)}>
          {t('Send another message')}
        </Button>
      </div>
    );
  }

  const onSubmit = handleSubmit((values) =>
    mutation.mutate(values, {
      onSuccess: (res) => {
        setSent(translateMessage(res.message));
        reset({ name: values.name, email: values.email, subject: '', message: '' });
      },
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">{t('Send us a message')}</h2>
        <p className="mt-1 text-sm text-slate-500">{t('Fill in the form and our support team will get back to you shortly.')}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={t('Full name')} required autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input label={t('Email')} type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
      </div>
      <Input label={t('Subject')} required placeholder={t('How can we help?')} error={errors.subject?.message} {...register('subject')} />
      <Textarea
        label={t('Message')}
        required
        rows={6}
        maxLength={3000}
        placeholder={t('Tell us a bit more — include your order number if it’s about an order.')}
        error={errors.message?.message}
        {...register('message')}
      />
      <Button type="submit" size="lg" loading={mutation.isPending} rightIcon={<Send className="size-4" />} className="w-full sm:w-auto">
        {t('Send message')}
      </Button>
    </form>
  );
}
