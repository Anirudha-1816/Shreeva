import mongoose from 'mongoose';

// Smoking profile for reduce or quit mode
const smokingProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true, unique: true },
    mode: { type: String, enum: ['reduce', 'quit'], required: true },
    baselineCigarettesPerDay: { type: Number, default: 10 },
    dailyTarget: { type: Number, required: true },
    packPrice: { type: Number, default: 200 },
    cigarettesPerPack: { type: Number, default: 20 },
    quitDate: { type: Date }, // only for quit mode
    lastCigaretteAt: { type: Date },
    // Stats
    totalCigarettesAvoided: { type: Number, default: 0 },
    moneySaved: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const SmokingProfile = mongoose.model('SmokingProfile', smokingProfileSchema);

const smokingLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    time: { type: Date, default: Date.now },
    trigger: { type: String, enum: ['stress', 'boredom', 'social', 'after_meal', 'other'] },
    count: { type: Number, default: 1 },
  },
  { timestamps: true }
);

smokingLogSchema.index({ userId: 1, time: -1 });
export const SmokingLog = mongoose.model('SmokingLog', smokingLogSchema);

const cravingLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    time: { type: Date, default: Date.now },
    notes: { type: String },
    resisted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

cravingLogSchema.index({ userId: 1, time: -1 });
export const CravingLog = mongoose.model('CravingLog', cravingLogSchema);