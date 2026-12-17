import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as journalService from '../services/journalService.js';

export const createEntry = asyncHandler(async (req, res) => {
  const entry = await journalService.createEntry(req.user._id, req.body);
  res.status(201).json({ success: true, data: entry });
});

export const getEntries = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, tag } = req.query;
  const result = await journalService.getEntries(req.user._id, Number(page), Number(limit), tag);
  res.json({ success: true, data: result });
});

export const getMoodTrend = asyncHandler(async (req, res) => {
  const { days = 30 } = req.query;
  const result = await journalService.getMoodTrend(req.user._id, Number(days));
  res.json({ success: true, data: result });
});

export const updateEntry = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const entry = await journalService.updateEntry(req.user._id, id, req.body);
  res.json({ success: true, data: entry });
});

export const deleteEntry = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await journalService.deleteEntry(req.user._id, id);
  res.json({ success: true, data: result });
});

export const getTags = asyncHandler(async (req, res) => {
  const tags = await journalService.getTags(req.user._id);
  res.json({ success: true, data: tags });
});