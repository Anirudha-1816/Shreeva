import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as questService from '../services/questService.js';

export const getTodaysQuests = asyncHandler(async (req, res) => {
  const quests = await questService.getTodaysQuests(req.user._id);
  res.json({ success: true, data: quests });
});

export const completeQuest = asyncHandler(async (req, res) => {
  const { questKey } = req.params;
  const quest = await questService.completeQuest(req.user._id, questKey);
  res.json({ success: true, data: quest });
});

export const getWeeklyChallenge = asyncHandler(async (req, res) => {
  const challenge = await questService.getWeeklyChallenge(req.user._id);
  res.json({ success: true, data: challenge });
});