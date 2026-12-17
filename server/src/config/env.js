import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
dotenv.config();

const isDevelopment = process.env.NODE_ENV !== 'production';
const generatedSecrets = [];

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
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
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

  if (generatedSecrets.length > 0) {
    console.warn(
      `Development-only ephemeral JWT secrets generated for ${generatedSecrets.join(', ')}. ` +
      'Existing sessions will be invalidated when the server restarts.'
    );
  }

  const accessSecret = env.JWT_ACCESS_SECRET;
  if (accessSecret && accessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters long');
  }
  if (accessSecret && /^(your_|change_me|replace_me)/i.test(accessSecret)) {
    throw new Error('JWT_ACCESS_SECRET must be replaced with a unique random value');
  }

  if (!isDevelopment && !accessSecret) {
    throw new Error('JWT_ACCESS_SECRET is required in production');
  }
}