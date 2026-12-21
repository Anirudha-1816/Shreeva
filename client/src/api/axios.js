import axios, { AxiosError } from 'axios';
import { getApiErrorMessage } from './response';
import { readAccessToken, writeAccessToken } from './accessTokenStorage';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://shreeva-2.onrender.com'
)
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/, '') + '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let accessToken = readAccessToken();
const rateLimitCooldowns = new Map();

export const setAccessToken = (token) => {
  accessToken = token || null;
  writeAccessToken(accessToken);
};

export const getAccessToken = () => accessToken;

const getRateLimitScope = (url = '') => {
  const path = getApiPath(url);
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

api.interceptors.request.use((config) => {
  config.headers.Authorization = accessToken ? `Bearer ${accessToken}` : undefined;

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

    const requestPath = getApiPath(error.config?.url || '');
    const isCredentialSubmission = /^auth\/(login|signup)(\/|$)/.test(requestPath);
    if (error.response?.status === 401 && !isCredentialSubmission) {
      setAccessToken(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('shreeva:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;