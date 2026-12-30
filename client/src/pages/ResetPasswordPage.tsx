import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, CircleCheckBig, LinkIcon, LockKeyhole } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { resetPasswordSchema, type ResetPasswordInput } from '@shop/shared';
import { authApi } from '@/api/endpoints';
import { getErrorMessage, getErrorStatus, getFieldErrors } from '@/api/client';
import { Button, ButtonLink } from '@/components/ui';
import { AuthLayout, FormAlert, PasswordInput, PasswordStrengthMeter, applyServerErrors } from '@/features/auth/components';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';

const backToLogin = (
  <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700 hover:underline">
    <ArrowLeft className="size-4" /> {t('Back to sign in')}
  </Link>
);

function InvalidToken({ message }: { message?: string }) {
  return (
    <AuthLayout title={t('Reset link invalid')} icon={<LinkIcon className="size-5.5" />} footer={backToLogin}>
      <div className="space-y-6">
        <FormAlert title={t('This link can’t be used')}>
          {message ?? t('The password reset link is missing, invalid or has expired. Reset links are valid for 1 hour and can only be used once.')}
        </FormAlert>
        <ButtonLink to="/forgot-password" size="lg" fullWidth>
          {t('Request a new link')}
        </ButtonLink>
      </div>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  useDocumentTitle(t('Reset password'));
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const mutation = useMutation({ mutationFn: (body: ResetPasswordInput) => authApi.resetPassword(body) });

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({ resolver: zodResolver(resetPasswordSchema), defaultValues: { token, password: '', confirmPassword: '' } });
  const password = useWatch({ control, name: 'password' }) ?? '';

  const onSubmit = handleSubmit((values) =>
    mutation.mutateAsync(values).catch((error: unknown) => {
      applyServerErrors(error, setError, ['password', 'confirmPassword']);
    }),
  );

  const tokenRejected = mutation.isError && getErrorStatus(mutation.error) === 400 && !getFieldErrors(mutation.error);

  if (token.length < 10) return <InvalidToken />;
  if (tokenRejected) return <InvalidToken message={getErrorMessage(mutation.error)} />;

  if (mutation.isSuccess) {
    return (
      <AuthLayout title={t('Password updated')} icon={<CircleCheckBig className="size-5.5" />}>
        <div className="space-y-6">
          <p className="text-slate-600">
            {t('Your password has been reset.')} {t('For your security, you’ve been signed out of all devices — sign in with your new password to continue.')}
          </p>
          <ButtonLink to="/login" size="lg" fullWidth>
            {t('Continue to sign in')}
          </ButtonLink>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t('Set a new password')}
      subtitle={t('Choose a strong password you haven’t used before.')}
      icon={<LockKeyhole className="size-5.5" />}
      footer={backToLogin}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {mutation.isError && !getFieldErrors(mutation.error) && <FormAlert>{getErrorMessage(mutation.error)}</FormAlert>}
        {errors.token?.message && <FormAlert>{errors.token.message}</FormAlert>}
        <input type="hidden" {...register('token')} />
        <div className="space-y-2.5">
          <PasswordInput
            label={t('New password')}
            autoComplete="new-password"
            placeholder={t('Create a new password')}
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordStrengthMeter password={password} />
        </div>
        <PasswordInput
          label={t('Confirm new password')}
          autoComplete="new-password"
          placeholder={t('Repeat your new password')}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" size="lg" fullWidth loading={mutation.isPending}>
          {t('Reset password')}
        </Button>
      </form>
    </AuthLayout>
  );
}
