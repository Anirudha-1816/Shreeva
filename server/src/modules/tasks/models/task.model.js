import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    dueDate: { type: Date },
    dueTime: { type: String }, // e.g., "14:30"
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['todo', 'in_progress', 'done'], default: 'todo' },
    completedAt: { type: Date },
    tags: [{ type: String, trim: true }],
    subtasks: [{
      title: { type: String, required: true },
      completed: { type: Boolean, default: false },
    }],
    recurring: {
      enabled: { type: Boolean, default: false },
      frequency: { type: String, enum: ['daily', 'weekly', 'monthly'], default: 'daily' },
      until: { type: Date },
    },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Goal' },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    // For tracking XP
    completedXpAwarded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Indexes for common queries
taskSchema.index({ userId: 1, dueDate: 1 });
taskSchema.index({ userId: 1, status: 1 });
taskSchema.index({ userId: 1, tags: 1 });

export const Task = mongoose.model('Task', taskSchema);