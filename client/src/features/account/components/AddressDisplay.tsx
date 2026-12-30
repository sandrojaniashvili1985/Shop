import { Phone } from 'lucide-react';
import { cn } from '@/lib/cn';

interface AddressLike {
  fullName: string;
  phone?: string | null;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export function AddressDisplay({ address, className, showPhone = true }: { address: AddressLike; className?: string; showPhone?: boolean }) {
  return (
    <address className={cn('text-sm not-italic leading-relaxed text-slate-600', className)}>
      <span className="block font-semibold text-slate-900">{address.fullName}</span>
      <span className="block">
        {address.line1}
        {address.line2 ? `, ${address.line2}` : ''}
      </span>
      <span className="block">
        {[address.city, address.state, address.postalCode].filter(Boolean).join(', ')}
      </span>
      <span className="block">{address.country}</span>
      {showPhone && address.phone && (
        <span className="mt-1.5 flex items-center gap-1.5 text-slate-500">
          <Phone className="size-3.5" aria-hidden /> {address.phone}
        </span>
      )}
    </address>
  );
}
