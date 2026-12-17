import { UserAchievement } from '../models/userAchievement.model.js';
import { UserXp } from '../models/userXp.model.js';
import { XpEvent } from '../models/xpEvent.model.js';
import { recordXp } from './xpService.js';

// Achievement definitions - data-driven for easy tuning
const ACHIEVEMENTS = {
  FIRST_STEP: {
    name: 'First Step',
    description: 'Created your first account',
    icon: '👣',
    rarity: 'common',
    check: async (userId) => true, // Always true on first login
  },
  SEVEN_DAY_STREAK: {
    name: '7-Day Streak',
    description: 'Completed at least one action for 7 consecutive days',
    icon: '🔥',
    rarity: 'uncommon',
    xpReward: 25,
    check: async (userId) => {
      const userXp = await UserXp.findOne({ userId });
      return userXp?.streak >= 7 || false;
    },
  },
  THIRTY_DAY_STREAK: {
    name: '30-Day Streak',
    description: 'Completed at least one action for 30 consecutive days',
    icon: '🔥🔥',
    rarity: 'rare',
    xpReward: 50,
    check: async (userId) => {
      const userXp = await UserXp.findOne({ userId });
      return userXp?.streak >= 30 || false;
    },
  },
  HUNDRED_DAY_STREAK: {
    name: '100-Day Streak',
    description: 'Completed at least one action for 100 consecutive days',
    icon: '🔥🔥🔥',
    rarity: 'epic',
    xpReward: 100,
    check: async (userId) => {
      const userXp = await UserXp.findOne({ userId });
      return userXp?.streak >= 100 || false;
    },
    milestone: 100,
  },
  THREE_HUNDRED_SIXTY_FIVE_DAYS: {
    name: '365-Day Streak',
    description: 'Completed at least one action for 365 consecutive days',
    icon: '🔥🔥🔥🔥',
    rarity: 'legendary',
    xpReward: 200,
    check: async (userId) => {
      const userXp = await UserXp.findOne({ userId });
      return userXp?.streak >= 365 || false;
    },
    milestone: 365,
  },
  TASK_MASTER: {
    name: 'Task Master',
    description: 'Completed 100 tasks',
    icon: '✅',
    rarity: 'uncommon',
    check: async (userId) => {
      const count = await XpEvent.countDocuments({ userId, action: 'COMPLETE_TASK' });
      return count >= 100;
    },
  },
  WORKOUT_WARRIOR: {
    name: '50 Workouts',
    description: 'Completed 50 workouts',
    icon: '💪',
    rarity: 'uncommon',
    check: async (userId) => {
      const events = await XpEvent.countDocuments({ userId, action: 'COMPLETE_WORKOUT' });
      return events >= 50;
    },
  },
  JOURNAL_HABIT: {
    name: 'Journal Habit',
    description: 'Wrote 14 diary entries',
    icon: '📖',
    rarity: 'common',
    check: async (userId) => {
      const events = await XpEvent.countDocuments({ userId, action: 'WRITE_DIARY' });
      return events >= 14;
    },
  },
  FOCUS_MASTER: {
    name: 'Focus Master',
    description: 'Completed 25 focus sessions',
    icon: '⏰',
    rarity: 'uncommon',
    check: async (userId) => {
      const events = await XpEvent.countDocuments({ userId, action: 'FINISH_FOCUS_SESSION' });
      return events >= 25;
    },
  },
  MONEY_SAVED: {
    name: 'Money Saved',
    description: 'Saved ₹5000 through budgeting',
    icon: '💰',
    rarity: 'rare',
    check: async (userId) => {
      // This will be computed from transaction model
      return false; // Placeholder
    },
  },
  REVIEW_REGULAR: {
    name: 'Review Regular',
    description: 'Completed 7 daily reviews in a row',
    icon: '📅',
    rarity: 'rare',
    check: async (userId) => {
      const events = await XpEvent.countDocuments({ userId, action: 'COMPLETE_DAILY_REVIEW' });
      return events >= 7;
    },
  },
};

// Export achievement definitions for seeding
export const AchievementDefinitions = ACHIEVEMENTS;

// Get all achievements a user has unlocked
export const getUserAchievements = async (userId) => {
  const achievements = await UserAchievement.find({ userId });
  const unlockedKeys = new Set(achievements.map((a) => a.achievementKey));

  // Check for newly unlocked achievements
  const unlocked = [];

  for (const [key, def] of Object.entries(ACHIEVEMENTS)) {
    if (unlockedKeys.has(key)) {
      unlocked.push({ ...def, key, unlocked: true });
    } else {
      unlocked.push({ ...def, key, unlocked: false });
    }
  }

  return unlocked;
};

// Check for achievements after an XP action
export const checkAchievements = async (userId, actionKey, referenceId) => {
  const newlyUnlocked = [];

  for (const [key, def] of Object.entries(ACHIEVEMENTS)) {
    // Skip if already unlocked
    const existing = await UserAchievement.findOne({ userId, achievementKey: key });
    if (existing) continue;

    // Check if condition is met
    const unlocked = await def.check(userId);
    if (unlocked) {
      await UserAchievement.create({
        userId,
        achievementKey: key,
        referenceId,
      });
      newlyUnlocked.push({ ...def, key });

      // Award bonus XP if applicable
      if (def.xpReward) {
        await recordXp(userId, `ACHIEVEMENT_${key}`, def.xpReward, `ach-${key}-${Date.now()}`);
      }
    }
  }

  return newlyUnlocked;
};

// Helper for streak milestone rewards
export function getStreakMilestoneReward(streak) {
  const milestones = [7, 30, 100, 365];
  for (let i = 0; i < milestones.length; i++) {
    if (streak === milestones[i]) {
      return {
        xp: [25, 50, 100, 200][i],
        milestone: milestones[i],
      };
    }
  }
  return null;
}