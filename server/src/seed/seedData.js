import mongoose from 'mongoose';
import { Exercise } from '../modules/fitness/models/exercise.model.js';
import { Category } from '../modules/finance/models/category.model.js';
import { User } from '../modules/auth/models/user.model.js';

const exercises = [
  { name: 'Push-ups', muscleGroup: 'chest', equipment: 'bodyweight', isDefault: true },
  { name: 'Bench Press', muscleGroup: 'chest', equipment: 'barbell', isDefault: true },
  { name: 'Deadlift', muscleGroup: 'back', equipment: 'barbell', isDefault: true },
  { name: 'Pull-ups', muscleGroup: 'back', equipment: 'bodyweight', isDefault: true },
  { name: 'Squats', muscleGroup: 'legs', equipment: 'barbell', isDefault: true },
  { name: 'Leg Press', muscleGroup: 'legs', equipment: 'machine', isDefault: true },
  { name: 'Overhead Press', muscleGroup: 'shoulders', equipment: 'barbell', isDefault: true },
  { name: 'Dips', muscleGroup: 'arms', equipment: 'bodyweight', isDefault: true },
  { name: 'Barbell Row', muscleGroup: 'back', equipment: 'barbell', isDefault: true },
  { name: 'Plank', muscleGroup: 'core', equipment: 'bodyweight', isDefault: true },
  { name: 'Running', muscleGroup: 'cardio', equipment: 'none', isDefault: true },
  { name: 'Cycling', muscleGroup: 'cardio', equipment: 'none', isDefault: true },
];

const defaultCategories = [
  { name: 'Salary', type: 'income', icon: '💼', color: '#4ADE80' },
  { name: 'Freelance', type: 'income', icon: '💻', color: '#4ADE80' },
  { name: 'Food', type: 'expense', icon: '🍽️', color: '#EF4444' },
  { name: 'Rent', type: 'expense', icon: '🏠', color: '#EF4444' },
  { name: 'Transport', type: 'expense', icon: '🚗', color: '#EF4444' },
  { name: 'Entertainment', type: 'expense', icon: '🎬', color: '#EF4444' },
  { name: 'Shopping', type: 'expense', icon: '🛍️', color: '#EF4444' },
  { name: 'Healthcare', type: 'expense', icon: '💊', color: '#EF4444' },
  { name: 'Transportation', type: 'expense', icon: '🚠', color: '#EF4444' },
  { name: 'Utilities', type: 'expense', icon: '💡', color: '#EF4444' },
  { name: 'Dining Out', type: 'expense', icon: '🍴', color: '#EF4444' },
  { name: 'Subscriptions', type: 'expense', icon: '📱', color: '#EF4444' },
  { name: 'Savings', type: 'expense', icon: '💰', color: '#22C55E' },
  { name: 'Investment', type: 'expense', icon: '📈', color: '#22C55E' },
];

export async function seedDatabase(userId) {
  const exerciseOps = exercises.map((exercise) => ({
    updateOne: {
      filter: { name: exercise.name, isDefault: true },
      update: { $setOnInsert: exercise },
      upsert: true,
    },
  }));
  await Exercise.bulkWrite(exerciseOps);

  if (!userId) {
    console.log('Seeded default exercises; categories require a user ID');
    return;
  }
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error('A valid user ID is required to seed categories');
  }
  if (!await User.exists({ _id: userId })) {
    throw new Error('The requested user does not exist');
  }

  const categoryOps = defaultCategories.map((category) => ({
    updateOne: {
      filter: { userId, name: category.name, type: category.type },
      update: { $setOnInsert: { ...category, userId, isDefault: true } },
      upsert: true,
    },
  }));
  await Category.bulkWrite(categoryOps);
  console.log('Seeded default exercises and missing user categories');
}

export default seedDatabase;
