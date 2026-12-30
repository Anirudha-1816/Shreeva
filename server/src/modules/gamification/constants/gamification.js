export const XP_VALUES = {
  COMPLETE_TASK: 10,
  COMPLETE_TASK_HIGH_PRIORITY: 15,
  LOG_HABIT: 10,
  ALL_HABITS_BONUS: 25,
  COMPLETE_WORKOUT: 25,
  NEW_PR_BONUS: 15,
  LOG_MEALS_DAILY: 10,
  DAILY_WATER_GOAL: 10,
  LOG_SLEEP: 10,
  LOG_EXPENSE_DAILY: 5,
  WEEKLY_BUDGET_MET: 30,
  CIGARETTE_LIMIT_MET: 20,
  RESIST_CRAVING: 5, // max 3 per day
  FINISH_FOCUS_SESSION: 10,
  WRITE_DIARY: 10,
  COMPLETE_DAILY_REVIEW: 15,
  COMPLETE_WEEKLY_REVIEW: 40,
  MILESTONE_ACHIEVED: 30,
  GOAL_ACHIEVED: 100,
  COMPLETE_DAILY_QUEST: 20,
  COMPLETE_DAY_PLAN: 20,
};

export const DAILY_XP_CAP = 500;

export const RANKS = [
  { level: 0, title: 'Rookie' },
  { level: 10, title: 'Apprentice' },
  { level: 20, title: 'Warrior' },
  { level: 30, title: 'Veteran' },
  { level: 40, title: 'Master' },
  { level: 50, title: 'Legend' },
];

export function calculateLevel(xp) {
  // XP needed from n to n+1 = 100 + 50 * n
  // Total XP for level L = sum_{n=0}^{L-1} (100 + 50*n) = 100*L + 25*L*(L-1)
  let level = 0;
  let accumulatedXp = 0;
  while (true) {
    const xpForNext = 100 + 50 * level;
    if (xp < accumulatedXp + xpForNext) {
      break;
    }
    accumulatedXp += xpForNext;
    level++;
  }
  return level;
}

export function getRankTitle(level) {
  const rank = [...RANKS].reverse().find((r) => level >= r.level);
  return rank ? rank.title : 'Rookie';
}
