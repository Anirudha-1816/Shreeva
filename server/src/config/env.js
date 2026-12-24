import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
dotenv.config();

const isDevelopment = process.env.NODE_ENV !== 'production';
const generatedSecrets = [];
const isProduction = !isDevelopment;
const cookieSameSite = (process.env.AUTH_COOKIE_SAME_SITE || (isProduction ? 'none' : 'lax')).toLowerCase();

const getJwtSecret = (name) => {
  const configuredSecret = process.env[name];
  if (configuredSecret) return configuredSecret;
  if (!isDevelopment) return undefined;

  generatedSecrets.push(name);
  return randomBytes(32).toString('hex');
};

export const env = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGO_URI: process.env.MONGO_URI || process.env.MONGO_DB_URL,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  JWT_ACCESS_SECRET: getJwtSecret('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: getJwtSecret('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '30d',
  AUTH_COOKIE_SAME_SITE: cookieSameSite,
  AUTH_COOKIE_DOMAIN: process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined,
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY?.trim() || undefined,
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY?.trim() || undefined,
  VAPID_SUBJECT: process.env.VAPID_SUBJECT?.trim() || undefined,
  BCRYPT_COST: 12,
};

export const requiredEnvVars = [
  'MONGO_URI',
];

export function validateEnv() {
  const missing = requiredEnvVars.filter((key) => {
    if (key === 'MONGO_URI') {
      return !process.env.MONGO_URI && !process.env.MONGO_DB_URL;
    }
    return !process.env[key];
  });
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  const vapidValues = [
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
    env.VAPID_SUBJECT,
  ];
  const configuredVapidValues = vapidValues.filter(Boolean).length;
  if (configuredVapidValues > 0 && configuredVapidValues < vapidValues.length) {
    throw new Error('VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT must be configured together');
  }
  if (isProduction && configuredVapidValues !== vapidValues.length) {
    throw new Error('VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT are required in production');
  }
  if (
    env.VAPID_PUBLIC_KEY
    && !/^[A-Za-z0-9_-]{80,90}$/.test(env.VAPID_PUBLIC_KEY)
  ) {
    throw new Error('VAPID_PUBLIC_KEY is not a valid generated VAPID public key');
  }
  if (
    env.VAPID_PRIVATE_KEY
    && !/^[A-Za-z0-9_-]{40,50}$/.test(env.VAPID_PRIVATE_KEY)
  ) {
    throw new Error('VAPID_PRIVATE_KEY is not a valid generated VAPID private key');
  }
  if (env.VAPID_SUBJECT && !/^(mailto:\S+@\S+|https:\/\/\S+)$/i.test(env.VAPID_SUBJECT)) {
    throw new Error('VAPID_SUBJECT must be a mailto: address or an HTTPS URL');
  }

  if (generatedSecrets.length > 0) {
    console.warn(
      `Development-only ephemeral JWT secrets generated for ${generatedSecrets.join(', ')}. ` +
      'Existing sessions will be invalidated when the server restarts.'
    );
  }

  for (const [name, secret] of [
    ['JWT_ACCESS_SECRET', env.JWT_ACCESS_SECRET],
    ['JWT_REFRESH_SECRET', env.JWT_REFRESH_SECRET],
  ]) {
    if (secret && secret.length < 32) {
      throw new Error(`${name} must be at least 32 characters long`);
    }
    if (secret && /^(your_|change_me|replace_me)/i.test(secret)) {
      throw new Error(`${name} must be replaced with a unique random value`);
    }
  }

  if (isProduction && !env.JWT_ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET is required in production');
  }
  if (isProduction && !env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_REFRESH_SECRET is required in production');
  }
  if (
    isProduction
    && env.JWT_ACCESS_SECRET
    && env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET
  ) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values');
  }
  if (!['lax', 'strict', 'none'].includes(env.AUTH_COOKIE_SAME_SITE)) {
    throw new Error('AUTH_COOKIE_SAME_SITE must be lax, strict, or none');
  }
  if (env.AUTH_COOKIE_SAME_SITE === 'none' && !isProduction) {
    throw new Error('AUTH_COOKIE_SAME_SITE=none requires NODE_ENV=production and HTTPS');
  }
}