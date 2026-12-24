import { z } from 'zod';

const trustedPushServiceHosts = [
  'fcm.googleapis.com',
  'push.services.mozilla.com',
  'notify.windows.com',
  'push.apple.com',
];

const isTrustedPushEndpoint = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && trustedPushServiceHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
};

const endpointSchema = z.string()
  .url()
  .max(2048)
  .refine(isTrustedPushEndpoint, 'Push endpoint must belong to a supported push service');

const subscriptionSchema = z.object({
  endpoint: endpointSchema,
  expirationTime: z.number().finite().nonnegative().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(16).max(256),
    auth: z.string().min(16).max(256),
  }).strict(),
}).strict();

export const savePushSubscriptionSchema = subscriptionSchema;
export const removePushSubscriptionSchema = z.object({
  endpoint: endpointSchema.optional(),
}).strict();
