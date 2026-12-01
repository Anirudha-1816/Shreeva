import mongoose from "mongoose";

const citySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  state: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
});

// same city name is allowed in different states, but not twice in the same state
// state comes first so this index also makes "get cities of one state" fast
citySchema.index(
  { state: 1, name: 1 },
  { unique: true }
);

export const City = mongoose.model("City", citySchema);