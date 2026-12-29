import mongoose from 'mongoose';

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    dueDate: { type: Date },
    dueTime: { type: String },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    dueDate: { type: Date },
    dueTime: { type: String }, // e.g., "14:30"
    taskType: { type: String, enum: ['normal', 'complex'] },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['todo', 'in_progress', 'done'], default: 'todo' },
    completedAt: { type: Date },
    tags: [{ type: String, trim: true }],
    subtasks: { type: [subtaskSchema], default: undefined },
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
taskSchema.index({ userId: 1, taskType: 1, status: 1 });
taskSchema.index({ userId: 1, tags: 1 });

taskSchema.pre('validate', function validateTaskTypeRules() {
  const subtasks = this.subtasks || [];
  if (this.taskType === 'normal' && subtasks.length) {
    this.invalidate('subtasks', 'Normal Tasks cannot contain subtasks');
  }
  if (this.taskType === 'complex') {
    const allComplete = subtasks.length > 0 && subtasks.every((subtask) => subtask.completed);
    if ((this.status === 'done') !== allComplete) {
      this.invalidate('status', 'Complex Task status must match subtask completion');
    }
  }
});

export const Task = mongoose.model('Task', taskSchema);