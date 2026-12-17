import mongoose from 'mongoose';

const xpEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, required: true },
    amount: { type: Number, required: true },
    referenceId: { type: String, required: true },
    date: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

// Idempotency constraint per user and referenceId
xpEventSchema.index({ userId: 1, referenceId: 1 }, { unique: true });

export const XpEvent = mongoose.model('XpEvent', xpEventSchema);
