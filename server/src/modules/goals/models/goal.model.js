import mongoose from 'mongoose';

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    targetDate: { type: Date },
    completedAt: { type: Date },
    isCompleted: { type: Boolean, default: false },
  }
);

const goalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: { type: String, enum: ['health', 'career', 'finance', 'learning', 'relationships', 'personal'], required: true },
    type: { type: String, enum: ['short', 'long'], required: true },
    targetDate: { type: Date },
    progress: { type: Number, default: 0 }, // percentage or manual value
    status: { type: String, enum: ['active', 'achieved', 'paused'], default: 'active' },
    milestones: [milestoneSchema],
    // Link to tasks for automatic progress
    taskIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
  },
  { timestamps: true }
);

goalSchema.index({ userId: 1, category: 1 });
export const Goal = mongoose.model('Goal', goalSchema);