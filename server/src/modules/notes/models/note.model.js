import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, trim: true },
    body: { type: String, required: true },
    tags: [{ type: String, trim: true }],
    pinned: { type: Boolean, default: false },
    color: { type: String, default: '#111113' },
    isArchived: { type: Boolean, default: false },
    reminder: { type: Date },
    // Privacy: only visible to user
  },
  { timestamps: true }
);

noteSchema.index({ userId: 1, pinned: 1, updatedAt: -1 });
noteSchema.index({ userId: 1, title: 'text', body: 'text' });
export const Note = mongoose.model('Note', noteSchema);