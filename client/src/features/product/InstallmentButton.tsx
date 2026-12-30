import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/ui';
import { usePaymentOptions } from '@/features/checkout/useCheckout';
import { pickInstallmentPlan } from '@/features/payments/bogCalculator';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

/** Lets the customer see the monthly payments. Hidden until instalments are switched on for the shop. */
export function InstallmentButton({ amount, disabled, onChosen }: { amount: number; disabled: boolean; onChosen: () => void }) {
  const { data: options } = usePaymentOptions();
  const [loading, setLoading] = useState(false);
  const clientId = options?.installmentClientId;
  if (!clientId) return null;

  const open = async () => {
    setLoading(true);
    try {
      if (await pickInstallmentPlan(clientId, amount)) onChosen();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="outline" size="lg" fullWidth className="h-11" leftIcon={<CalendarClock className="size-4.5" />} loading={loading} disabled={disabled} onClick={() => void open()}>
      {t('Buy in instalments')}
    </Button>
  );
}
