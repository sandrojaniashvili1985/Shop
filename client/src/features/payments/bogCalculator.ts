import type { InstallmentPlan } from '@shop/shared';
import { locale, t } from '@/lib/i18n';

/** What the bank's script (https://webstatic.bog.ge/bog-sdk/bog-sdk.js) puts on `window`. */
interface BogSdk {
  Calculator: {
    open: (options: {
      amount: number;
      bnpl: boolean;
      onClose: () => void;
      onRequest: (
        selected: { amount: number; month: number; discount_code: string },
        successCb: (orderId: string) => void,
        closeCb: () => void,
      ) => void | boolean;
      onComplete: (result: { redirectUrl: string }) => boolean;
    }) => void;
    close?: () => void;
  };
}

declare global {
  interface Window {
    BOG?: BogSdk;
  }
}

let loading: Promise<BogSdk> | null = null;

function loadSdk(clientId: string) {
  loading ??= new Promise<BogSdk>((resolve, reject) => {
    const fail = () => {
      loading = null;
      script.remove();
      reject(new Error(t('The bank’s instalment calculator could not be loaded. Please try again or choose another payment method.')));
    };
    const script = document.createElement('script');
    script.src = `https://webstatic.bog.ge/bog-sdk/bog-sdk.js?version=2&client_id=${encodeURIComponent(clientId)}&lang=${locale}`;
    script.async = true;
    script.onload = () => (window.BOG?.Calculator ? resolve(window.BOG) : fail());
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

/**
 * Shows the bank's instalment calculator. Resolves with the plan the customer picked, or null when they closed it.
 * The order itself is created afterwards, on our server.
 */
export async function pickInstallmentPlan(clientId: string, amount: number): Promise<InstallmentPlan | null> {
  const { Calculator } = await loadSdk(clientId);
  return new Promise((resolve) => {
    Calculator.open({
      amount,
      bnpl: false,
      onClose: () => resolve(null),
      onRequest: ({ month, discount_code }, _successCb, closeCb) => {
        // Resolved before closing, because closing also calls onClose.
        resolve({ month: Number(month), discountCode: discount_code });
        closeCb();
      },
      onComplete: () => false,
    });
  });
}
