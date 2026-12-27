import mongoose from "mongoose";

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || "bechedaw_db";

  if (!uri) {
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  await mongoose.connect(uri, { dbName });
  console.log(`MongoDB connected: ${dbName}`);
};