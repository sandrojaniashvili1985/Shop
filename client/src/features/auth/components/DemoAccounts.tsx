import { ShieldUser, User } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { id: 'customer', label: 'Customer', email: 'customer@shop.dev', password: 'Customer123!', icon: User },
  { id: 'admin', label: 'Admin', email: 'admin@shop.dev', password: 'Admin123!', icon: ShieldUser },
] as const;

export function DemoAccounts({ onSelect }: { onSelect: (account: { email: string; password: string }) => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Demo accounts</p>
      <p className="mt-0.5 text-xs text-slate-500">Fill in sample credentials to explore the store.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {DEMO_ACCOUNTS.map(({ id, label, email, password, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelect({ email, password })}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-brand-300 hover:shadow-sm"
            aria-label={`Fill in the ${label.toLowerCase()} demo account`}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900">{label}</span>
              <span className="block truncate text-xs text-slate-500">{email}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
