import axios, { AxiosError } from 'axios';
import { getApiErrorMessage } from './response';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://shreeva-2.onrender.com'
)
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/, '') + '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise;
const rateLimitCooldowns = new Map();
const AUTH_SESSION_KEY = 'shreeva.auth-session';

export const rememberAuthSession = () => {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(AUTH_SESSION_KEY, '1');
  }
};

export const clearAuthSession = () => {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(AUTH_SESSION_KEY);
  }
};

const hasAuthSession = () => (
  typeof window !== 'undefined'
  && window.localStorage.getItem(AUTH_SESSION_KEY) === '1'
);

const getRateLimitScope = (url = '') => {
  const path = getApiPath(url);
  if (/^auth\/(login|signup|refresh|logout)(\/|$)/.test(path)) return 'auth-mutations';
  if (/^auth\/me(\/|$)/.test(path)) return 'auth-read';
  return 'api';
};

const getApiPath = (url = '') => url
  .split('?')[0]
  .replace(/^\/+/, '')
  .replace(/^api\/v1\//, '');

const getRetryAfterMs = (headers) => {
  const value = headers?.['retry-after'];
  if (value === undefined) return 0;

  const seconds = Number(value);
  const retryAt = Number.isFinite(seconds)
    ? Date.now() + seconds * 1000
    : Date.parse(value);
  return Number.isFinite(retryAt) ? Math.max(0, retryAt - Date.now()) : 0;
};

api.interceptors.request.use((config) => {
  const scope = getRateLimitScope(config.url);
  const cooldownUntil = rateLimitCooldowns.get(scope);
  if (!cooldownUntil) return config;
  if (cooldownUntil <= Date.now()) {
    rateLimitCooldowns.delete(scope);
    return config;
  }

  const retryAfter = Math.max(1, Math.ceil((cooldownUntil - Date.now()) / 1000));
  const error = new AxiosError('Request paused until the server rate limit resets.', 'ERR_RATE_LIMITED', config);
  error.response = {
    status: 429,
    statusText: 'Too Many Requests',
    headers: { 'retry-after': String(retryAfter) },
    data: { success: false, message: 'Too many requests, please try again later.' },
    config,
  };
  return Promise.reject(error);
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 429) {
      const retryAfterMs = getRetryAfterMs(error.response.headers);
      if (retryAfterMs > 0) {
        const scope = getRateLimitScope(error.config?.url);
        const cooldownUntil = Date.now() + retryAfterMs;
        rateLimitCooldowns.set(scope, Math.max(rateLimitCooldowns.get(scope) || 0, cooldownUntil));
      }

      const data = error.response.data;
      error.response.data = {
        ...(data && typeof data === 'object' && !Array.isArray(data) ? data : {}),
        success: false,
        message: getApiErrorMessage(error, 'Too many requests, please try again later.'),
      };
      error.message = error.response.data.message;
    }

    const originalRequest = error.config;
    const requestUrl = originalRequest?.url || '';
    const requestPath = getApiPath(requestUrl);
    const isAuthRequest = /^auth\/(login|signup|refresh|logout)(\/|$)/.test(requestPath);
    const canRefreshSession = [
      'Authentication token missing',
      'Invalid or expired access token',
    ].includes(error.response?.data?.message) && hasAuthSession();
    if (
      canRefreshSession
      && originalRequest
      && !originalRequest._retry
      && !isAuthRequest
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = api.post('/auth/refresh').finally(() => {
            refreshPromise = null;
          });
        }
        await refreshPromise;
        return api(originalRequest);
      } catch (refreshError) {
        if (refreshError.response?.status === 401) clearAuthSession();
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export default api;