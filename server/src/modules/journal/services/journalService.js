import { JournalEntry } from '../models/journal.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';

export const createEntry = async (userId, data) => {
  const entry = await JournalEntry.create({ ...data, userId });

  // Award XP for writing diary entry (once per day)
  await recordXp(
    userId,
    'WRITE_DIARY',
    10,
    `diary-${entry._id}`
  );

  return entry;
};

export const getEntries = async (userId, page = 1, limit = 20, tag) => {
  const query = { userId };
  const skip = (page - 1) * limit;

  if (tag) {
    query.tags = { $in: [tag] };
  }

  const [entries, total] = await Promise.all([
    JournalEntry.find(query)
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit),
    JournalEntry.countDocuments(query),
  ]);

  return {
    entries,
    meta: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
};

export const getMoodTrend = async (userId, days = 30) => {
  const startDate = new Date();
  startDate.setUTCDate(startDate.getUTCDate() - days);

  const entries = await JournalEntry.find({
    userId,
    date: { $gte: startDate },
    mood: { $exists: true },
  }).select('date mood');

  const trend = entries.map(e => ({ date: e.date, mood: e.mood }));
  return { trend };
};

export const updateEntry = async (userId, entryId, data) => {
  const entry = await JournalEntry.findOneAndUpdate(
    { userId, _id: entryId },
    withoutUserId(data),
    { returnDocument: 'after', runValidators: true }
  );
  if (!entry) {
    throw new ApiError(404, 'Journal entry not found');
  }
  return entry;
};

export const deleteEntry = async (userId, entryId) => {
  const entry = await JournalEntry.findOneAndDelete({ userId, _id: entryId });
  if (!entry) {
    throw new ApiError(404, 'Journal entry not found');
  }
  return { message: 'Entry deleted' };
};

export const getTags = async (userId) => {
  const entries = await JournalEntry.find({ userId }).select('tags');
  const tagSet = new Set();
  entries.forEach(e => e.tags?.forEach(t => tagSet.add(t)));
  return [...tagSet];
};