import { env } from './env.js';

const parseOrigin = (value) => {
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
};

export const getAllowedClientOrigins = () => {
  const configuredOrigins = [
    env.CLIENT_URL,
    ...(process.env.CLIENT_URLS || '').split(','),
  ];
  const developmentOrigins = env.NODE_ENV === 'production'
    ? []
    : [
      'http://localhost:5173',
      'http://localhost:4173',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:4173',
    ];

  return new Set(
    [...configuredOrigins, ...developmentOrigins]
      .map((origin) => parseOrigin(origin))
      .filter(Boolean)
  );
};

export const isTrustedClientOrigin = (origin) => (
  !origin || getAllowedClientOrigins().has(parseOrigin(origin))
);
