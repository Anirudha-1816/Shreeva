import { env } from '../../../config/env.js';

export const REFRESH_COOKIE_NAME = 'shreeva_refresh';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const getRefreshCookieOptions = ({
  nodeEnv = env.NODE_ENV,
  sameSite = env.AUTH_COOKIE_SAME_SITE,
  domain = env.AUTH_COOKIE_DOMAIN,
} = {}) => ({
  httpOnly: true,
  secure: nodeEnv === 'production',
  sameSite,
  path: REFRESH_COOKIE_PATH,
  ...(domain ? { domain } : {}),
});

export const setRefreshCookie = (res, token) => {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...getRefreshCookieOptions(),
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
};

export const clearRefreshCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
};

export const getRefreshCookie = (req) => {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REFRESH_COOKIE_NAME}=`));
  if (!cookie) return null;

  const value = cookie.slice(REFRESH_COOKIE_NAME.length + 1);
  try {
    return decodeURIComponent(value) || null;
  } catch {
    return null;
  }
};
