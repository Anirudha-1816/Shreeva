
import mongoose from "mongoose";

const { Schema, model } = mongoose;

// Profile schema
const profileSchema = new Schema(
  {
    avatarUrl: {
      type: String,
      default: null,
      trim: true,
      validate: {
        validator: (value) =>
          value === null || /^https?:\/\/.+/i.test(value),
        message: "Please provide a valid avatar URL",
      },
    },

    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: [50, "Bio cannot exceed 250 characters"],
    },

    phoneNumber: {
      type: String,
      default: null,
      trim: true,
      validate: {
        validator: (value) =>
          value === null || /^\+?[1-9]\d{7,14}$/.test(value),
        message: "Please provide a valid phone number",
      },
    },
  },
  { _id: false }
);

// User schema
const userSchema = new Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: [2, "Name must contain at least 2 characters"],
      maxlength: [30, "Name cannot exceed 30 characters"],
      match: [
        /^[a-zA-Z\s'-]+$/,
        "Name can only contain letters, spaces, apostrophes and hyphens",
      ],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address",
      ],
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      maxlength: [72, "Password cannot exceed 72 bytes for bcrypt"],
      select: false,
      validate: {
        validator: (value) =>
          /[a-z]/.test(value) &&
          /[A-Z]/.test(value) &&
          /\d/.test(value) &&
          /[^a-zA-Z0-9]/.test(value),
        message:
          "Password must contain uppercase, lowercase, number and special character",
      },
    },

    status: {
      type: String,
      enum: ["active", "suspended", "closed"],
      default: "active",
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    city: {
        type :String,
        require : true
    },

    profile: {
      type: profileSchema,
      default: () => ({}),
    },
  },
  { timestamps: true }
);

const User = model("User", userSchema);

export default User;
