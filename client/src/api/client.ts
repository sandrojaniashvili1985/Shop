import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiError } from '@shop/shared';
import { locale, t, translateMessage } from '@/lib/i18n';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'Accept-Language': locale },
  timeout: 20_000,
});

type RetryableConfig = AxiosRequestConfig & { _retry?: boolean };

const AUTH_PATHS_WITHOUT_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

let refreshPromise: Promise<void> | null = null;
let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

export function refreshSession() {
  refreshPromise ??= api
    .post('/auth/refresh')
    .then(() => undefined)
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const original = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = original?.url ?? '';
    if (status === 401 && original && !original._retry && !AUTH_PATHS_WITHOUT_REFRESH.some((p) => url.startsWith(p))) {
      original._retry = true;
      try {
        await refreshSession();
        return api(original);
      } catch {
        onSessionExpired?.();
      }
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown, fallback = t('Something went wrong. Please try again.')) {
  if (axios.isAxiosError<ApiError>(error)) {
    if (!error.response) return t('Network error — please check your connection.');
    const message = error.response.data?.message;
    return message ? translateMessage(message) : fallback;
  }
  if (error instanceof Error) return translateMessage(error.message);
  return fallback;
}

export function getErrorStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function getFieldErrors(error: unknown): Record<string, string[]> | undefined {
  const details = axios.isAxiosError<ApiError>(error) ? error.response?.data?.details : undefined;
  return details && Object.fromEntries(Object.entries(details).map(([field, messages]) => [field, messages.map(translateMessage)]));
}
