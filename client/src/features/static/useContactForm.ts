import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { contactSchema, type ContactInput } from '@shop/shared';
import { getErrorMessage, getFieldErrors } from '@/api/client';
import { miscApi } from '@/api/endpoints';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

const FIELDS = ['name', 'email', 'subject', 'message'] as const;

export function useContactForm() {
  const user = useAuthStore((s) => s.user);
  const form = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: user ? `${user.firstName} ${user.lastName}` : '',
      email: user?.email ?? '',
      subject: '',
      message: '',
    },
  });
  useEffect(() => {
    if (user && !form.getValues('email')) {
      form.reset({ ...form.getValues(), name: `${user.firstName} ${user.lastName}`, email: user.email });
    }
  }, [user, form]);

  const mutation = useMutation({
    mutationFn: (values: ContactInput) => miscApi.contact(values),
    onError: (error) => {
      const fields = getFieldErrors(error);
      let mapped = false;
      for (const field of FIELDS) {
        const message = fields?.[field]?.[0];
        if (message) {
          form.setError(field, { message });
          mapped = true;
        }
      }
      if (!mapped) toast.error(getErrorMessage(error));
    },
  });
  return { form, mutation };
}
