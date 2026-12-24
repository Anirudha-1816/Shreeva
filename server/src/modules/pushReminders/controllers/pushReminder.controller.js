import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as pushReminderService from '../services/pushReminderService.js';

export const getPushConfiguration = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: pushReminderService.getPushConfiguration() });
});

export const getSubscriptionStatus = asyncHandler(async (req, res) => {
  const status = await pushReminderService.getSubscriptionStatus(req.user._id);
  res.json({ success: true, data: status });
});

export const saveSubscription = asyncHandler(async (req, res) => {
  await pushReminderService.saveSubscription(req.user._id, req.body);
  res.json({ success: true, data: { subscribed: true } });
});

export const removeSubscription = asyncHandler(async (req, res) => {
  await pushReminderService.removeSubscription(req.user._id, req.body.endpoint);
  res.json({ success: true, data: { subscribed: false } });
});
