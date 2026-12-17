import mongoose from 'mongoose';

const savingsGoalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    targetAmount: { type: Number, required: true, min: 0 },
    currentAmount: { type: Number, default: 0 },
    targetDate: { type: Date },
    color: { type: String, default: '#4ADE80' }, // success green
    isCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

savingsGoalSchema.index({ userId: 1, name: 1 }, { unique: true });

export const SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema);