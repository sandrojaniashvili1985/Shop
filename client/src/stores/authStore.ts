import { create } from 'zustand';
import type { User } from '@shop/shared';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthState {
  user: User | null;
  status: AuthStatus;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'loading',
  setUser: (user) => set({ user, status: user ? 'authenticated' : 'guest' }),
}));

export const selectIsAuthenticated = (s: AuthState) => s.status === 'authenticated';
export const selectIsAdmin = (s: AuthState) => s.user?.role === 'ADMIN';
