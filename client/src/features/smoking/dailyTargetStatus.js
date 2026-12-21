export const getDailyTargetStatus = (count, target) => ({
  reached: target > 0 && count === target,
  exceeded: count > target,
});
