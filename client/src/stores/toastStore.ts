import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: { label: string; onClick: () => void };
  duration: number;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id' | 'duration'> & { duration?: number }) => number;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { duration: 4000, ...toast, id }] }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

type ToastOptions = Partial<Pick<Toast, 'description' | 'action' | 'duration'>>;

export const toast = {
  success: (title: string, opts?: ToastOptions) => useToastStore.getState().push({ title, variant: 'success', ...opts }),
  error: (title: string, opts?: ToastOptions) => useToastStore.getState().push({ title, variant: 'error', ...opts }),
  info: (title: string, opts?: ToastOptions) => useToastStore.getState().push({ title, variant: 'info', ...opts }),
  warning: (title: string, opts?: ToastOptions) => useToastStore.getState().push({ title, variant: 'warning', ...opts }),
};
