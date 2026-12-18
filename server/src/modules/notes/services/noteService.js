import { Note } from '../models/note.model.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';

export const createNote = async (userId, data) => {
  const note = await Note.create({ ...data, userId });
  return note;
};

export const getNotes = async (userId, { query, page = 1, limit = 20, tag, pinned } = {}) => {
  const filter = { userId };
  const skip = (page - 1) * limit;

  if (tag) filter.tags = { $in: [tag] };
  if (pinned !== undefined) filter.pinned = pinned;

  let queryObj = Note.find(filter);
  if (query) {
    queryObj = queryObj.find({ $text: { $search: query } });
  }

  const [notes, total] = await Promise.all([
    queryObj.sort({ pinned: -1, updatedAt: -1 }).skip(skip).limit(limit),
    Note.countDocuments(filter),
  ]);

  return {
    notes,
    meta: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
};

export const updateNote = async (userId, noteId, data) => {
  const note = await Note.findOneAndUpdate(
    { userId, _id: noteId },
    withoutUserId(data),
    { returnDocument: 'after', runValidators: true }
  );
  if (!note) throw new ApiError(404, 'Note not found');
  return note;
};

export const deleteNote = async (userId, noteId) => {
  const note = await Note.findOneAndDelete({ userId, _id: noteId });
  if (!note) throw new ApiError(404, 'Note not found');
  return { message: 'Note deleted' };
};

export const archiveNote = async (userId, noteId) => {
  const note = await Note.findOneAndUpdate(
    { userId, _id: noteId },
    { isArchived: true },
    { returnDocument: 'after' }
  );
  if (!note) throw new ApiError(404, 'Note not found');
  return note;
};

export const togglePin = async (userId, noteId) => {
  const note = await Note.findOneAndUpdate(
    { userId, _id: noteId },
    { $set: { pinned: { $not: '$pinned' } } },
    { returnDocument: 'after' }
  );
  if (!note) throw new ApiError(404, 'Note not found');
  return note;
};