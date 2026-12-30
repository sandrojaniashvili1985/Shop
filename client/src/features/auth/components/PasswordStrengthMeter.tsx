import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';

const LEVELS = [
  { label: t('Too weak'), bar: 'bg-rose-500', text: 'text-rose-600' },
  { label: t('Weak'), bar: 'bg-orange-500', text: 'text-orange-600' },
  { label: t('Fair'), bar: 'bg-amber-500', text: 'text-amber-600' },
  { label: t('Good'), bar: 'bg-lime-500', text: 'text-lime-700' },
  { label: t('Strong'), bar: 'bg-emerald-500', text: 'text-emerald-600' },
];

function passwordScore(password: string) {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (password.length < 8) score = Math.min(score, 1);
  return Math.min(4, score);
}

export function PasswordStrengthMeter({ password, className }: { password: string; className?: string }) {
  const score = passwordScore(password);
  const level = LEVELS[score];
  const rules = [
    { ok: password.length >= 8, label: t('8+ characters') },
    { ok: /[A-Za-z]/.test(password), label: t('A letter') },
    { ok: /\d/.test(password), label: t('A number') },
  ];
  return (
    <div className={cn('space-y-2', className)} aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={cn('h-1.5 rounded-full transition-colors duration-300', password && score >= i ? level.bar : 'bg-slate-200')}
            />
          ))}
        </div>
        {password && <span className={cn('w-16 text-right text-xs font-semibold', level.text)}>{level.label}</span>}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {rules.map((r) => (
          <li key={r.label} className={cn('flex items-center gap-1 transition-colors', r.ok ? 'text-emerald-600' : 'text-slate-400')}>
            <Check className="size-3.5" aria-hidden />
            {r.label}
            <span className="sr-only">{r.ok ? t('(met)') : t('(not met)')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
