import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, KeyRound, Mail, MailCheck, Wrench } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@shop/shared';
import { authApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { Button, ButtonLink, Input } from '@/components/ui';
import { AuthLayout, FormAlert, applyServerErrors } from '@/features/auth/components';
import { useDocumentTitle } from '@/hooks';
import { t, tx } from '@/lib/i18n';

/** Turns an absolute reset URL (pointing at the client origin) into an in-app relative path. */
function toAppPath(url: string) {
  try {
    const parsed = new URL(url, window.location.origin);
    return `/reset-password${parsed.search}`;
  } catch {
    return null;
  }
}

export default function ForgotPasswordPage() {
  useDocumentTitle(t('Forgot password'));
  const mutation = useMutation({ mutationFn: (body: ForgotPasswordInput) => authApi.forgotPassword(body) });
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } });

  const onSubmit = handleSubmit((values) =>
    mutation.mutateAsync(values).catch((error: unknown) => {
      applyServerErrors(error, setError, ['email']);
    }),
  );

  const backToLogin = (
    <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700 hover:underline">
      <ArrowLeft className="size-4" /> {t('Back to sign in')}
    </Link>
  );

  if (mutation.isSuccess) {
    const devPath = mutation.data.devResetUrl ? toAppPath(mutation.data.devResetUrl) : null;
    return (
      <AuthLayout title={t('Check your inbox')} icon={<MailCheck className="size-5.5" />} footer={backToLogin}>
        <div className="space-y-5">
          <p className="text-slate-600">
            {t('If an account exists for that email, we’ve sent a link to reset your password.')}
          </p>
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
            <Mail className="size-5 shrink-0 text-brand-600" aria-hidden />
            <p>
              {tx('Sent to {strong}. The link expires in 1 hour — check your spam folder if you don’t see it.', { strong: <strong className="font-semibold text-slate-900">{getValues('email')}</strong> })}
            </p>
          </div>
          {devPath && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="flex items-center gap-2 font-semibold">
                <Wrench className="size-4" /> {t('Development mode')}
              </p>
              <p className="mt-1 text-amber-800">{t('Emails aren’t sent in development. Use this link to reset the password directly:')}</p>
              <Link to={devPath} className="mt-3 inline-flex font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-950">
                {t('Open reset password page')}
              </Link>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/login" variant="primary">
              {t('Return to sign in')}
            </ButtonLink>
            <Button variant="outline" onClick={() => mutation.reset()}>
              {t('Use a different email')}
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t('Forgot your password?')}
      subtitle={t('No worries. Enter the email you signed up with and we’ll send you a reset link.')}
      icon={<KeyRound className="size-5.5" />}
      footer={backToLogin}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {mutation.isError && !errors.email && <FormAlert>{getErrorMessage(mutation.error)}</FormAlert>}
        <Input
          label={t('Email address')}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<Mail className="size-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <Button type="submit" size="lg" fullWidth loading={mutation.isPending}>
          {t('Send reset link')}
        </Button>
      </form>
    </AuthLayout>
  );
}
