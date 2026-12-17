import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { validateEnv } from './src/config/env.js';
import connectToDataBase from './src/config/dataBaseConnection.js';
import { seedDatabase } from './src/seed/seedData.js';

dotenv.config();

try {
  validateEnv();
  await connectToDataBase();
  await seedDatabase(process.argv[2]);
} catch (error) {
  console.error('Database seed failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
