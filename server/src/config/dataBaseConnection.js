import mongoose from "mongoose";

const connectToDataBase = async () => {
  const mongoUri = process.env.MONGO_DB_URL;
  if (!mongoUri) {
    throw new Error("MONGO_DB_URL is not configured");
  }

  await mongoose.connect(mongoUri);
  console.log(`Database connected: ${mongoose.connection.name}`);
};

export default connectToDataBase;
