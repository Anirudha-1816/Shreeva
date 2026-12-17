import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    period: { type: String, enum: ['weekly', 'monthly', 'yearly'], default: 'monthly' },
    spent: { type: Number, default: 0 },
    warningThreshold: { type: Number, default: 0.8 }, // 80% warning
    periodStart: { type: Date, default: () => new Date() },
    periodEnd: { type: Date, required: true },
    isCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

budgetSchema.index({ userId: 1, categoryId: 1, periodStart: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);