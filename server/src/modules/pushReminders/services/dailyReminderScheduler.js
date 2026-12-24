import cron from 'node-cron';
import { DailyReminderDelivery } from '../models/dailyReminderDelivery.model.js';
import { PushSubscription } from '../models/pushSubscription.model.js';
import { isPushConfigured, sendDailyReminders } from './pushReminderService.js';

export const startDailyReminderScheduler = async () => {
  if (!isPushConfigured()) {
    console.warn('Daily push reminders are disabled because VAPID credentials are not configured');
    return null;
  }

  await Promise.all([
    PushSubscription.createIndexes(),
    DailyReminderDelivery.createIndexes(),
  ]);

  const task = cron.schedule(
    '30 12 * * *',
    () => {
      sendDailyReminders().catch((error) => {
        console.error('Daily push reminder job failed', error);
      });
    },
    { timezone: 'Asia/Kolkata' }
  );
  console.log('Daily push reminder scheduler started for 12:30 PM Asia/Kolkata');
  return task;
};
