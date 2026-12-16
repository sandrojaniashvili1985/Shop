import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { loginSchema } from '@shop/shared';
import { getErrorMessage, getErrorStatus } from '@/api/client';
import { Button, Checkbox, Input } from '@/components/ui';
import { AuthLayout, DemoAccounts, FormAlert, PasswordInput, applyServerErrors } from '@/features/auth/components';
import { useLogin } from '@/features/auth/hooks';
import { useDocumentTitle } from '@/hooks';
import { toast } from '@/stores/toastStore';

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const login = useLogin();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const user = await login.mutateAsync(values);
      toast.success(`Welcome back, ${user.firstName}!`, { description: 'You’re now signed in.' });
      navigate(from && from !== '/login' ? from : '/account', { replace: true });
    } catch (error) {
      if (getErrorStatus(error) === 401) setServerError('Invalid email or password');
      else if (!applyServerErrors(error, setError, ['email', 'password'])) setServerError(getErrorMessage(error));
    }
  });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle={from ? 'Sign in to continue where you left off.' : 'Sign in to track orders, manage addresses and check out faster.'}
      icon={<LogIn className="size-5.5" />}
      footer={
        <>
          New to Lumen?{' '}
          <Link to="/register" state={location.state} className="font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {serverError && <FormAlert>{serverError}</FormAlert>}
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<Mail className="size-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex items-center justify-between gap-4">
          <Checkbox label="Remember me" defaultChecked name="remember" />
          <Link to="/forgot-password" className="text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          Sign in
        </Button>
        <DemoAccounts
          onSelect={({ email, password }) => {
            setServerError(null);
            setValue('email', email, { shouldValidate: true });
            setValue('password', password, { shouldValidate: true });
          }}
        />
      </form>
    </AuthLayout>
  );
}
