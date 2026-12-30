import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { changePasswordSchema } from '@shop/shared';
import { getErrorMessage, getFieldErrors } from '@/api/client';
import { Button } from '@/components/ui';
import { AccountPageHeader } from '@/features/account/components';
import { useChangePassword } from '@/features/account/hooks';
import { FormAlert, PasswordInput, PasswordStrengthMeter, applyServerErrors } from '@/features/auth/components';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function SecurityPage() {
  useDocumentTitle(t('Security'));
  const change = useChangePassword();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(changePasswordSchema), defaultValues: EMPTY });
  const newPassword = useWatch({ control, name: 'newPassword' }) ?? '';

  const onSubmit = handleSubmit(async (values) => {
    try {
      await change.mutateAsync(values);
      reset(EMPTY);
      toast.success(t('Password changed'), { description: t('Use your new password next time you sign in.') });
    } catch (error) {
      applyServerErrors(error, setError, ['currentPassword', 'newPassword', 'confirmPassword']);
    }
  });

  return (
    <div>
      <AccountPageHeader title={t('Security')} description={t('Change your password to keep your account secure.')} />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_300px]">
        <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
          {change.isError && !getFieldErrors(change.error) && <FormAlert>{getErrorMessage(change.error)}</FormAlert>}
          <PasswordInput
            id="current-password"
            label={t('Current password')}
            autoComplete="current-password"
            required
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <div className="space-y-2.5">
            <PasswordInput
              id="new-password"
              label={t('New password')}
              autoComplete="new-password"
              required
              leftIcon={<KeyRound className="size-4" />}
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <PasswordStrengthMeter password={newPassword} />
          </div>
          <PasswordInput
            id="confirm-password"
            label={t('Confirm new password')}
            autoComplete="new-password"
            required
            leftIcon={<KeyRound className="size-4" />}
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <div className="flex justify-end border-t border-slate-100 pt-6">
            <Button type="submit" loading={isSubmitting}>
              {t('Update password')}
            </Button>
          </div>
        </form>
        <aside className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
          <p className="flex items-center gap-2 font-semibold text-slate-900">
            <ShieldCheck className="size-4.5 text-emerald-600" aria-hidden /> {t('Password tips')}
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>{t('Use at least 8 characters — longer is stronger.')}</li>
            <li>{t('Mix letters, numbers and symbols.')}</li>
            <li>{t('Avoid reusing passwords from other sites.')}</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
