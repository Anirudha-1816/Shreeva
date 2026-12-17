import mongoose from 'mongoose';

const journalEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, trim: true },
    body: { type: String, required: true },
    mood: { type: Number, min: 1, max: 5 }, // 1-5 rating
    moodLabel: { type: String, enum: ['Terrible', 'Bad', 'Neutral', 'Good', 'Great'] },
    tags: [{ type: String, trim: true }],
    date: { type: Date, default: Date.now, index: true },
    // Privacy: only visible to user
  },
  { timestamps: true }
);

journalEntrySchema.index({ userId: 1, date: -1 });
export const JournalEntry = mongoose.model('JournalEntry', journalEntrySchema);