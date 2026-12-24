import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dailyReviewSchema,
  weeklyReviewSchema,
} from '../src/modules/reviews/validations/review.validator.js';

test('daily and weekly reviews require at least one reflection before awarding XP', () => {
  assert.equal(dailyReviewSchema.safeParse({}).success, false);
  assert.equal(dailyReviewSchema.safeParse({ win: 'Finished a difficult task' }).success, true);
  assert.equal(weeklyReviewSchema.safeParse({}).success, false);
  assert.equal(weeklyReviewSchema.safeParse({ reflection: 'I made steady progress' }).success, true);
});

test('weekly review input cannot set server-controlled XP data', () => {
  const parsed = weeklyReviewSchema.safeParse({ summary: 'A good week', xpEarned: 5000 });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.xpEarned, undefined);
});
