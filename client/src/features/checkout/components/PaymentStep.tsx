import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, CreditCard, FlaskConical, Lock } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { paymentSchema, type PaymentInput } from '@shop/shared';
import { Button, Input } from '@/components/ui';
import { FormAlert } from '@/features/auth/components';
import { formatCardNumber, formatExpiry } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import { cardMaxDigits, detectCardBrand } from '../utils';
import { CardBrandMark } from './CardBrandMark';
import { StepActions, StepCard } from './StepCard';

const TEST_CARDS = [
  { label: 'Successful payment', number: '4242 4242 4242 4242' },
  { label: 'Declined payment', number: '4000 0000 0000 0002' },
];

function futureExpiry() {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String((d.getFullYear() + 3) % 100).padStart(2, '0')}`;
}

interface PaymentStepProps {
  initial: PaymentInput | null;
  error?: string | null;
  onBack: () => void;
  onComplete: (payment: PaymentInput) => void;
}

export function PaymentStep({ initial, error, onBack, onComplete }: PaymentStepProps) {
  const user = useAuthStore((s) => s.user);
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: initial ?? { cardName: '', cardNumber: '', expiry: '', cvc: '' },
  });
  const [cardNumber, cardName, expiry] = useWatch({ control, name: ['cardNumber', 'cardName', 'expiry'] });
  const brand = detectCardBrand(cardNumber ?? '');
  const cvcLength = brand === 'Amex' ? 4 : 3;

  const fillTestCard = (number: string) => {
    const opts = { shouldValidate: true, shouldDirty: true };
    setValue('cardNumber', number, opts);
    setValue('expiry', futureExpiry(), opts);
    setValue('cvc', '123', opts);
    if (!getValues('cardName') && user) setValue('cardName', `${user.firstName} ${user.lastName}`, opts);
  };

  // Keep the formatted values (not the parsed digits) so the form can be re-populated when editing.
  const onSubmit = handleSubmit(() => onComplete(getValues()));

  const digits = (cardNumber ?? '').replace(/\D/g, '');
  const masked = (digits.padEnd(16, '•').match(/.{1,4}/g) ?? []).join(' ');

  return (
    <StepCard title="Payment" description="All transactions are secure and encrypted." icon={<CreditCard className="size-5" />}>
      <form onSubmit={onSubmit} noValidate>
        {error && (
          <FormAlert title="Payment failed" className="mb-6">
            {error} Please check your details or try a different card.
          </FormAlert>
        )}

        <div className="grid gap-8 lg:grid-cols-[1fr_260px] xl:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            <Controller
              control={control}
              name="cardNumber"
              render={({ field }) => (
                <Input
                  id="card-number"
                  label="Card number"
                  required
                  inputMode="numeric"
                  autoComplete="cc-number"
                  placeholder="1234 5678 9012 3456"
                  leftIcon={<CreditCard className="size-4" />}
                  rightSlot={<CardBrandMark brand={brand} className="mr-1.5" />}
                  hint={brand ? `${brand} detected` : undefined}
                  error={errors.cardNumber?.message}
                  name={field.name}
                  ref={field.ref}
                  value={field.value ?? ''}
                  onBlur={field.onBlur}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, '');
                    field.onChange(formatCardNumber(raw.slice(0, cardMaxDigits(detectCardBrand(raw)))));
                  }}
                />
              )}
            />
            <Input
              id="card-name"
              label="Name on card"
              required
              autoComplete="cc-name"
              placeholder="Jane Appleseed"
              error={errors.cardName?.message}
              {...register('cardName')}
            />
            <div className="grid grid-cols-2 gap-4">
              <Controller
                control={control}
                name="expiry"
                render={({ field }) => (
                  <Input
                    id="card-expiry"
                    label="Expiry (MM/YY)"
                    required
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    placeholder="MM/YY"
                    maxLength={5}
                    error={errors.expiry?.message}
                    name={field.name}
                    ref={field.ref}
                    value={field.value ?? ''}
                    onBlur={field.onBlur}
                    onChange={(e) => field.onChange(formatExpiry(e.target.value))}
                  />
                )}
              />
              <Controller
                control={control}
                name="cvc"
                render={({ field }) => (
                  <Input
                    id="card-cvc"
                    label="CVC"
                    required
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    placeholder={brand === 'Amex' ? '1234' : '123'}
                    maxLength={cvcLength}
                    leftIcon={<Lock className="size-4" />}
                    error={errors.cvc?.message}
                    name={field.name}
                    ref={field.ref}
                    value={field.value ?? ''}
                    onBlur={field.onBlur}
                    onChange={(e) => field.onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                )}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div
              aria-hidden
              className="relative aspect-[1.586] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-slate-800 via-slate-900 to-brand-900 p-5 text-white shadow-pop max-lg:max-w-xs"
            >
              <div className="absolute -right-10 -top-10 size-40 rounded-full bg-brand-500/30 blur-2xl" />
              <div className="relative flex h-full flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="h-7 w-10 rounded-md bg-gradient-to-br from-amber-200 to-amber-400" />
                  <CardBrandMark brand={brand} />
                </div>
                <p className="font-mono text-base tracking-[0.12em] sm:text-lg">{masked}</p>
                <div className="flex items-end justify-between gap-3 text-[11px] uppercase tracking-wider text-white/70">
                  <span className="min-w-0 truncate">{cardName || 'Your name'}</span>
                  <span className="shrink-0">{expiry || 'MM/YY'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <FlaskConical className="size-4" aria-hidden /> This is a demo — no real payment is processed.
          </p>
          <p className="mt-1 text-xs text-amber-800">Use any future expiry date and any 3-digit CVC. Test cards:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {TEST_CARDS.map((card) => (
              <button
                key={card.number}
                type="button"
                onClick={() => fillTestCard(card.number)}
                className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-left text-xs transition-colors hover:border-amber-400"
              >
                <span className="block font-mono font-semibold text-slate-900">{card.number}</span>
                <span className="block text-slate-500">{card.label}</span>
              </button>
            ))}
          </div>
        </div>

        <StepActions>
          <Button variant="ghost" onClick={onBack} leftIcon={<ArrowLeft className="size-4" />}>
            Back to delivery
          </Button>
          <Button type="submit" size="lg" rightIcon={<ArrowRight className="size-4" />}>
            Review order
          </Button>
        </StepActions>
      </form>
    </StepCard>
  );
}
