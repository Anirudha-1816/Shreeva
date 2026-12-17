import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as noteService from '../services/noteService.js';

export const createNote = asyncHandler(async (req, res) => {
  const note = await noteService.createNote(req.user._id, req.body);
  res.status(201).json({ success: true, data: note });
});

export const getNotes = asyncHandler(async (req, res) => {
  const { query, page = 1, limit = 20, tag, pinned } = req.query;
  const result = await noteService.getNotes(req.user._id, { query, page: Number(page), limit: Number(limit), tag, pinned: pinned === 'true' });
  res.json({ success: true, data: result });
});

export const updateNote = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const note = await noteService.updateNote(req.user._id, id, req.body);
  res.json({ success: true, data: note });
});

export const deleteNote = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await noteService.deleteNote(req.user._id, id);
  res.json({ success: true, data: result });
});

export const archiveNote = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const note = await noteService.archiveNote(req.user._id, id);
  res.json({ success: true, data: note });
});

export const togglePin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const note = await noteService.togglePin(req.user._id, id);
  res.json({ success: true, data: note });
});