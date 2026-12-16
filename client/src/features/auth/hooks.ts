import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { LoginInput, RegisterInput, User } from '@shop/shared';
import { authApi, cartApi, wishlistApi } from '@/api/endpoints';
import { setSessionExpiredHandler } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import { useGuestCartStore } from '@/stores/cartStore';
import { useGuestWishlistStore } from '@/stores/wishlistStore';

/** Moves the guest cart & wishlist into the user's server-side cart/wishlist after authentication. */
async function mergeGuestData(queryClient: ReturnType<typeof useQueryClient>) {
  const cartItems = useGuestCartStore.getState().items;
  const wishlistIds = useGuestWishlistStore.getState().productIds;
  const tasks: Promise<unknown>[] = [];
  if (cartItems.length) {
    tasks.push(
      cartApi.merge(cartItems).then((lines) => {
        queryClient.setQueryData(qk.cart, lines);
        useGuestCartStore.getState().clear();
      }),
    );
  }
  if (wishlistIds.length) {
    tasks.push(
      wishlistApi.merge(wishlistIds).then((products) => {
        queryClient.setQueryData(qk.wishlist, products);
        useGuestWishlistStore.getState().clear();
      }),
    );
  }
  await Promise.allSettled(tasks);
}

export function useAuthBootstrap() {
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();

  useEffect(() => {
    setSessionExpiredHandler(() => {
      if (useAuthStore.getState().user) {
        setUser(null);
        queryClient.removeQueries({ queryKey: qk.cart });
        queryClient.removeQueries({ queryKey: qk.wishlist });
      }
    });
    let cancelled = false;
    authApi
      .me()
      .then(async (user) => {
        if (cancelled) return;
        setUser(user);
        await mergeGuestData(queryClient);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [setUser, queryClient]);
}

function useOnAuthenticated() {
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();
  return async (user: User) => {
    setUser(user);
    queryClient.removeQueries({ queryKey: ['orders'] });
    queryClient.removeQueries({ queryKey: qk.addresses });
    await mergeGuestData(queryClient);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.cart }),
      queryClient.invalidateQueries({ queryKey: qk.wishlist }),
    ]);
  };
}

export function useLogin() {
  const onAuthenticated = useOnAuthenticated();
  return useMutation({ mutationFn: (body: LoginInput) => authApi.login(body), onSuccess: onAuthenticated });
}

export function useRegister() {
  const onAuthenticated = useOnAuthenticated();
  return useMutation({ mutationFn: (body: RegisterInput) => authApi.register(body), onSuccess: onAuthenticated });
}

export function useLogout() {
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      setUser(null);
      queryClient.removeQueries({ queryKey: qk.cart });
      queryClient.removeQueries({ queryKey: qk.wishlist });
      queryClient.removeQueries({ queryKey: ['orders'] });
      queryClient.removeQueries({ queryKey: qk.addresses });
      queryClient.removeQueries({ queryKey: qk.admin.all });
    },
  });
}
