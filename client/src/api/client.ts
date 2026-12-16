import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiError } from '@shop/shared';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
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

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError<ApiError>(error)) {
    if (!error.response) return 'Network error — please check your connection.';
    return error.response.data?.message ?? fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export function getErrorStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function getFieldErrors(error: unknown): Record<string, string[]> | undefined {
  return axios.isAxiosError<ApiError>(error) ? error.response?.data?.details : undefined;
}
