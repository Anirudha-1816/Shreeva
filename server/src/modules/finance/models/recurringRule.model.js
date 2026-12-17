import mongoose from 'mongoose';

const recurringRuleSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', required: true },
    frequency: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly'], required: true },
    until: { type: Date }, // optional end date
    dayOfWeek: { type: Number, min: 0, max: 6 }, // For weekly: 0 = Sunday
    dayOfMonth: { type: Number, min: 1, max: 31 }, // For monthly
    lastGeneratedAt: { type: Date },
    isCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const RecurringRule = mongoose.model('RecurringRule', recurringRuleSchema);