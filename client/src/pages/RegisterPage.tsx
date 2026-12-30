import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, UserPlus, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { registerSchema, STORE } from '@shop/shared';
import { getErrorMessage, getErrorStatus } from '@/api/client';
import { Button, Checkbox, Input } from '@/components/ui';
import { AuthLayout, FormAlert, PasswordInput, PasswordStrengthMeter, applyServerErrors } from '@/features/auth/components';
import { useRegister } from '@/features/auth/hooks';
import { useDocumentTitle } from '@/hooks';
import { STORE_NAME } from '@/lib/constants';
import { t, tx } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

const FIELDS = ['firstName', 'lastName', 'email', 'password', 'confirmPassword', 'acceptTerms'] as const;

export default function RegisterPage() {
  useDocumentTitle(t('Create account'));
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const registerUser = useRegister();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '', confirmPassword: '' },
  });
  const password = useWatch({ control, name: 'password' }) ?? '';

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const user = await registerUser.mutateAsync(values);
      toast.success(t('Welcome to {storeName}, {firstName}!', { storeName: STORE_NAME, firstName: user.firstName }), { description: t('Your account has been created.') });
      navigate(from && from !== '/login' && from !== '/register' ? from : '/account', { replace: true });
    } catch (error) {
      if (getErrorStatus(error) === 409) {
        setError('email', { type: 'server', message: getErrorMessage(error, t('An account with this email already exists')) }, { shouldFocus: true });
      } else if (!applyServerErrors(error, setError, FIELDS)) {
        setServerError(getErrorMessage(error));
      }
    }
  });

  return (
    <AuthLayout
      title={t('Create your account')}
      subtitle={t('It only takes a minute. Save favourites, track orders and check out faster.')}
      icon={<UserPlus className="size-5.5" />}
      artTitle={t('Join the {shortName} community.', { shortName: STORE.shortName })}
      artText={t('Members get early access to new drops, exclusive offers and a wishlist that follows them across every device.')}
      footer={
        <>
          {tx('Already have an account? {link}', { link: <Link to="/login" state={location.state} className="font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            {t('Sign in')}
          </Link> })}
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {serverError && <FormAlert>{serverError}</FormAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label={t('First name')}
            autoComplete="given-name"
            leftIcon={<UserIcon className="size-4" />}
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input label={t('Last name')} autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
        </div>
        <Input
          label={t('Email address')}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<Mail className="size-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <div className="space-y-2.5">
          <PasswordInput
            label={t('Password')}
            autoComplete="new-password"
            placeholder={t('Create a password')}
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordStrengthMeter password={password} />
        </div>
        <PasswordInput
          label={t('Confirm password')}
          autoComplete="new-password"
          placeholder={t('Repeat your password')}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Checkbox
          label={
            <>
              {tx('I agree to the {link} and {link2}', { link: <Link to="/about" className="font-semibold text-brand-600 hover:underline">
                {t('Terms of Service')}
              </Link>, link2: <Link to="/about" className="font-semibold text-brand-600 hover:underline">
                {t('Privacy Policy')}
              </Link> })}
            </>
          }
          error={errors.acceptTerms?.message}
          {...register('acceptTerms')}
        />
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          {t('Create account')}
        </Button>
      </form>
    </AuthLayout>
  );
}
