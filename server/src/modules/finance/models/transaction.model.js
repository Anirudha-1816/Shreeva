import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['income', 'expense'], required: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    note: { type: String, trim: true },
    paymentMethod: { type: String, enum: ['cash', 'card', 'bank_transfer', 'upi', 'other'] },
    date: { type: Date, default: Date.now, index: true },
    recurringRuleId: { type: mongoose.Schema.Types.ObjectId, ref: 'RecurringRule' },
  },
  { timestamps: true }
);

transactionSchema.index({ userId: 1, date: -1 });
export const Transaction = mongoose.model('Transaction', transactionSchema);