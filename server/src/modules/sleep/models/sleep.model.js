import mongoose from 'mongoose';

const sleepLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bedtime: { type: Date, required: true },
    wakeTime: { type: Date, required: true },
    duration: { type: Number }, // in hours, calculated from bedtime/wakeTime
    quality: { type: Number, min: 1, max: 5 }, // 1-5 rating
    notes: { type: String, trim: true },
    loggedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

sleepLogSchema.pre('save', function(next) {
  if (this.bedtime && this.wakeTime) {
    const diffMs = this.wakeTime - this.bedtime;
    this.duration = Math.round((diffMs / (1000 * 60 * 60)) * 4) / 4; // Round to 0.25 hours
  }
  next();
});

sleepLogSchema.index({ userId: 1, loggedAt: -1 });
export const SleepLog = mongoose.model('SleepLog', sleepLogSchema);