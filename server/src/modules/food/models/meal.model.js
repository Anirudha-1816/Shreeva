import mongoose from 'mongoose';

const mealSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    mealType: { type: String, enum: ['breakfast', 'lunch', 'dinner', 'snack'], required: true },
    calories: { type: Number, default: 0 },
    protein: { type: Number, default: 0 },
    carbs: { type: Number, default: 0 },
    fat: { type: Number, default: 0 },
    loggedAt: { type: Date, default: Date.now, index: true },
    isFavorite: { type: Boolean, default: false },
    isJunkFood: { type: Boolean, default: false },
  },
  { timestamps: true }
);

mealSchema.index({ userId: 1, mealType: 1, loggedAt: -1 });
export const Meal = mongoose.model('Meal', mealSchema);

const waterLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true }, // in ml
    loggedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

waterLogSchema.index({ userId: 1, loggedAt: -1 });
export const WaterLog = mongoose.model('WaterLog', waterLogSchema);