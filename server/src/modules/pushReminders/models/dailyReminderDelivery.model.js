import mongoose from 'mongoose';

const dailyReminderDeliverySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reminderDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
      required: true,
    },
    attemptedSubscriptionCount: { type: Number, min: 0, default: 0 },
    deliveredSubscriptionCount: { type: Number, min: 0, default: 0 },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

dailyReminderDeliverySchema.index({ userId: 1, reminderDate: 1 }, { unique: true });

export const DailyReminderDelivery = mongoose.model(
  'DailyReminderDelivery',
  dailyReminderDeliverySchema
);
