import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, Phone, Save, UserRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { updateProfileSchema } from '@shop/shared';
import { getErrorMessage } from '@/api/client';
import { Button, Input } from '@/components/ui';
import { AccountPageHeader } from '@/features/account/components';
import { useUpdateProfile } from '@/features/account/hooks';
import { FormAlert, applyServerErrors } from '@/features/auth/components';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

export default function ProfilePage() {
  useDocumentTitle(t('Profile'));
  const user = useAuthStore((s) => s.user);
  const update = useUpdateProfile();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { firstName: user?.firstName ?? '', lastName: user?.lastName ?? '', phone: user?.phone ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const updated = await update.mutateAsync(values);
      reset({ firstName: updated.firstName, lastName: updated.lastName, phone: updated.phone ?? '' });
      toast.success(t('Profile updated'), { description: t('Your changes have been saved.') });
    } catch (error) {
      applyServerErrors(error, setError, ['firstName', 'lastName', 'phone']);
    }
  });

  return (
    <div>
      <AccountPageHeader title={t('Profile')} description={t('Keep your personal details up to date.')} />
      <form onSubmit={onSubmit} noValidate className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        {update.isError && !errors.firstName && !errors.lastName && !errors.phone && (
          <FormAlert className="mb-6">{getErrorMessage(update.error)}</FormAlert>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            id="profile-first-name"
            label={t('First name')}
            autoComplete="given-name"
            required
            leftIcon={<UserRound className="size-4" />}
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            id="profile-last-name"
            label={t('Last name')}
            autoComplete="family-name"
            required
            error={errors.lastName?.message}
            {...register('lastName')}
          />
          <Input
            id="profile-email"
            label={t('Email address')}
            type="email"
            value={user?.email ?? ''}
            readOnly
            disabled
            leftIcon={<Mail className="size-4" />}
            hint={t('Your email is used to sign in and can’t be changed.')}
            wrapperClassName="sm:col-span-2"
          />
          <Input
            id="profile-phone"
            label={t('Phone (optional)')}
            type="tel"
            autoComplete="tel"
            placeholder="+1 555 123 4567"
            leftIcon={<Phone className="size-4" />}
            error={errors.phone?.message}
            hint={t('Used only for delivery updates.')}
            wrapperClassName="sm:col-span-2"
            {...register('phone')}
          />
        </div>
        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Button variant="ghost" disabled={!isDirty || isSubmitting} onClick={() => reset()}>
            {t('Discard changes')}
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty} leftIcon={<Save className="size-4" />}>
            {t('Save changes')}
          </Button>
        </div>
      </form>
    </div>
  );
}
