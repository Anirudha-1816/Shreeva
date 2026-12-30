import axios, { AxiosError } from 'axios';
import { getApiErrorMessage } from './response';

const API_BASE_URL = '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let accessToken = null;
let refreshPromise = null;
const rateLimitCooldowns = new Map();

export const setAccessToken = (token) => {
  accessToken = token || null;
};

const emitRequestProgress = (type) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(`shreeva:api-request-${type}`));
  }
};

const finishRequestProgress = (config) => {
  if (!config?._shreevaProgressActive) return;
  config._shreevaProgressActive = false;
  emitRequestProgress('end');
};

const getRateLimitScope = (url = '') => {
  const path = getApiPath(url);
  if (/^auth\/refresh(\/|$)/.test(path)) return 'auth-refresh';
  if (/^auth\/(login|signup|logout)(\/|$)/.test(path)) return 'auth-mutations';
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

const isAuthEndpoint = (url = '') => (
  /^auth\/(login|signup|logout|refresh)(\/|$)/.test(getApiPath(url))
);

const requestRefreshSession = async () => {
  const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {}, {
    withCredentials: true,
    headers: { 'Content-Type': 'application/json' },
  });
  const session = response.data?.data;
  if (!session?.accessToken || !session?.user) {
    throw new Error('The session refresh response did not include a valid session.');
  }
  setAccessToken(session.accessToken);
  return session;
};

export const refreshAccessSession = () => {
  if (!refreshPromise) {
    const request = () => requestRefreshSession();
    const requestWithLock = () => (
      typeof navigator !== 'undefined' && navigator.locks?.request
        ? navigator.locks.request('shreeva-refresh-token', request)
        : request()
    );
    refreshPromise = requestWithLock()
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

api.interceptors.request.use((config) => {
  config.headers.Authorization = accessToken ? `Bearer ${accessToken}` : undefined;

  const scope = getRateLimitScope(config.url);
  const cooldownUntil = rateLimitCooldowns.get(scope);
  if (cooldownUntil && cooldownUntil > Date.now()) {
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
  }
  if (cooldownUntil) {
    rateLimitCooldowns.delete(scope);
  }

  if (!config._shreevaProgressActive) {
    config._shreevaProgressActive = true;
    emitRequestProgress('start');
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    finishRequestProgress(response.config);
    return response;
  },
  async (error) => {
    finishRequestProgress(error.config);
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

    if (error.response?.status === 401 && !isAuthEndpoint(error.config?.url)) {
      const requestConfig = error.config;
      if (requestConfig && !requestConfig._authRetried) {
        requestConfig._authRetried = true;
        try {
          const session = await refreshAccessSession();
          const token = session.accessToken;
          requestConfig.headers.Authorization = `Bearer ${token}`;
          return api(requestConfig);
        } catch (refreshError) {
          if (refreshError.response?.status === 401) {
            setAccessToken(null);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('shreeva:unauthorized'));
            }
          }
          return Promise.reject(refreshError);
        }
      }

      setAccessToken(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('shreeva:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;