import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { loginSchema, STORE } from '@shop/shared';
import { getErrorMessage, getErrorStatus } from '@/api/client';
import { Button, Checkbox, Input } from '@/components/ui';
import { AuthLayout, FormAlert, PasswordInput, applyServerErrors } from '@/features/auth/components';
import { useLogin } from '@/features/auth/hooks';
import { useDocumentTitle } from '@/hooks';
import { t, tx } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

export default function LoginPage() {
  useDocumentTitle(t('Sign in'));
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const login = useLogin();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const user = await login.mutateAsync(values);
      toast.success(t('Welcome back, {firstName}!', { firstName: user.firstName }), { description: t('You’re now signed in.') });
      navigate(from && from !== '/login' ? from : '/account', { replace: true });
    } catch (error) {
      if (getErrorStatus(error) === 401) setServerError(t('Invalid email or password'));
      else if (!applyServerErrors(error, setError, ['email', 'password'])) setServerError(getErrorMessage(error));
    }
  });

  return (
    <AuthLayout
      title={t('Welcome back')}
      subtitle={from ? t('Sign in to continue where you left off.') : t('Sign in to track orders, manage addresses and check out faster.')}
      icon={<LogIn className="size-5.5" />}
      footer={
        <>
          {tx('New to {shortName}? {link}', { shortName: STORE.shortName, link: <Link to="/register" state={location.state} className="font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            {t('Create an account')}
          </Link> })}
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {serverError && <FormAlert>{serverError}</FormAlert>}
        <Input
          label={t('Email address')}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<Mail className="size-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordInput
          label={t('Password')}
          autoComplete="current-password"
          placeholder={t('Enter your password')}
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex items-center justify-between gap-4">
          <Checkbox label={t('Remember me')} defaultChecked name="remember" />
          <Link to="/forgot-password" className="text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            {t('Forgot password?')}
          </Link>
        </div>
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          {t('Sign in')}
        </Button>
      </form>
    </AuthLayout>
  );
}
