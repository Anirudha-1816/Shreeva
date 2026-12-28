import webpush from 'web-push';
import { env } from '../../../config/env.js';
import { ApiError } from '../../../utils/ApiError.js';
import { DailyReminderDelivery } from '../models/dailyReminderDelivery.model.js';
import { PushSubscription } from '../models/pushSubscription.model.js';
import { getIndiaDateKey } from '../utils/indiaDate.js';

const reminderPayload = JSON.stringify({
  title: 'Shreeva! 🔔',
  body: "Your day isn't complete until you check in .Discipline is built through consistency. Let's build it together!",
  url: '/app/dashboard',
});

export const isPushConfigured = () => Boolean(
  env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT
);

const requirePushConfiguration = () => {
  if (!isPushConfigured()) {
    throw new ApiError(503, 'Push reminders are not configured on this server');
  }
};

export const getPushConfiguration = () => ({
  enabled: isPushConfigured(),
  publicKey: env.VAPID_PUBLIC_KEY || null,
});

export const getSubscriptionStatus = async (userId) => ({
  subscribed: Boolean(await PushSubscription.exists({
    userId,
    $or: [{ expirationTime: null }, { expirationTime: { $gt: new Date() } }],
  })),
});

export const saveSubscription = async (userId, subscription) => {
  requirePushConfiguration();
  await PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    {
      $set: {
        userId,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        expirationTime: subscription.expirationTime
          ? new Date(subscription.expirationTime)
          : null,
      },
      $setOnInsert: { endpoint: subscription.endpoint },
    },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
};

export const removeSubscription = async (userId, endpoint) => {
  if (endpoint) {
    await PushSubscription.deleteOne({ userId, endpoint });
    return;
  }
  await PushSubscription.deleteMany({ userId });
};

export const deleteUserPushData = async (userId, session) => {
  await PushSubscription.deleteMany({ userId }, { session });
  await DailyReminderDelivery.deleteMany({ userId }, { session });
};

export const sendDailyReminders = async (now = new Date()) => {
  requirePushConfiguration();
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  const reminderDate = getIndiaDateKey(now);
  await PushSubscription.deleteMany({ expirationTime: { $lte: now } });
  const userIds = await PushSubscription.distinct('userId', {
    $or: [{ expirationTime: null }, { expirationTime: { $gt: now } }],
  });

  for (const userId of userIds) {
    let delivery;
    try {
      delivery = await DailyReminderDelivery.create({ userId, reminderDate });
    } catch (error) {
      if (error?.code === 11000) continue;
      throw error;
    }

    const subscriptions = await PushSubscription.find({
      userId,
      $or: [{ expirationTime: null }, { expirationTime: { $gt: now } }],
    }).select('+endpoint +p256dh +auth');

    if (subscriptions.length === 0) {
      await DailyReminderDelivery.deleteOne({ _id: delivery._id });
      continue;
    }

    const results = await Promise.all(subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            expirationTime: subscription.expirationTime?.getTime() ?? null,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          reminderPayload
        );
        return true;
      } catch (error) {
        if ([404, 410].includes(error?.statusCode)) {
          await PushSubscription.deleteOne({ _id: subscription._id });
        } else {
          console.error('Daily push reminder delivery failed', {
            userId: String(userId),
            statusCode: error?.statusCode,
          });
        }
        return false;
      }
    }));

    const deliveredSubscriptionCount = results.filter(Boolean).length;
    await DailyReminderDelivery.updateOne(
      { _id: delivery._id },
      {
        $set: {
          status: deliveredSubscriptionCount > 0 ? 'sent' : 'failed',
          attemptedSubscriptionCount: subscriptions.length,
          deliveredSubscriptionCount,
          completedAt: new Date(),
        },
      }
    );
  }
};
