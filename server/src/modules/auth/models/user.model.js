import mongoose from 'mongoose';

const profilePhotoSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, select: false },
    mimeType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
    size: { type: Number, min: 1, max: 5 * 1024 * 1024, required: true },
    uploadedAt: { type: Date, required: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    dob: { type: Date, required: true },
    city: { type: String, required: true, trim: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    leaderboardOptIn: { type: Boolean, default: false },
    displayName: { type: String, trim: true },
    profilePhoto: { type: profilePhotoSchema },
    units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
    timezone: { type: String, default: 'UTC' },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
