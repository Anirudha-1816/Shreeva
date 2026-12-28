import { ApiError } from './ApiError.js';

export const startOfUtcDay = (value = new Date()) => {
  const date = new Date(value);
  date.setUTCHours(0, 0, 0, 0);
  return date;
};

export const startOfNextUtcDay = (value = new Date()) => {
  const date = startOfUtcDay(value);
  date.setUTCDate(date.getUTCDate() + 1);
  return date;
};

export const startOfUtcMonth = (year, month) => new Date(Date.UTC(year, month, 1));

export const utcDateRange = (startDate, endDate) => {
  const range = {};
  const isDateOnly = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);
  const parseDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime()) || (isDateOnly(value) && date.toISOString().slice(0, 10) !== value)) {
      throw new ApiError(400, 'Invalid date filter');
    }
    return date;
  };

  if (startDate) {
    const date = parseDate(startDate);
    range.$gte = isDateOnly(startDate) ? startOfUtcDay(date) : date;
  }
  if (endDate) {
    const date = parseDate(endDate);
    if (isDateOnly(endDate)) {
      range.$lt = startOfNextUtcDay(date);
    } else {
      range.$lte = date;
    }
  }

  return range;
};

const RANGE_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365,
};
const formatterCache = new Map();

const getZonedDateFormatter = (timeZone) => {
  if (!formatterCache.has(timeZone)) {
    try {
      formatterCache.set(timeZone, new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }));
    } catch {
      throw new ApiError(400, 'Invalid timezone');
    }
  }
  return formatterCache.get(timeZone);
};

const getDateKey = (date, timeZone) => {
  const parts = getZonedDateFormatter(timeZone).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const shiftDateKey = (dateKey, days) => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const getZonedDayBoundary = (dateKey, timeZone = 'UTC') => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    throw new ApiError(400, 'Invalid date filter');
  }
  const parsedDate = new Date(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== dateKey) {
    throw new ApiError(400, 'Invalid date filter');
  }

  getZonedDateFormatter(timeZone);
  const target = parsedDate.getTime();
  let lower = target - (36 * 60 * 60 * 1000);
  let upper = target + (36 * 60 * 60 * 1000);

  while (getDateKey(new Date(lower), timeZone) >= dateKey) lower -= 24 * 60 * 60 * 1000;
  while (getDateKey(new Date(upper), timeZone) < dateKey) upper += 24 * 60 * 60 * 1000;

  while (upper - lower > 1) {
    const midpoint = Math.floor((lower + upper) / 2);
    if (getDateKey(new Date(midpoint), timeZone) < dateKey) lower = midpoint;
    else upper = midpoint;
  }

  if (getDateKey(new Date(upper), timeZone) !== dateKey) {
    throw new ApiError(400, 'Date does not exist in timezone');
  }
  return new Date(upper);
};

export const getZonedDateRange = (range, timeZone = 'UTC', now = new Date()) => {
  const dayCount = RANGE_DAYS[range];
  if (!dayCount) throw new ApiError(400, 'Invalid date range');
  if (Number.isNaN(new Date(now).getTime())) throw new ApiError(400, 'Invalid date range');

  const current = new Date(now);
  const todayKey = getDateKey(current, timeZone);
  const startKey = shiftDateKey(todayKey, -(dayCount - 1));
  const nextDayKey = shiftDateKey(todayKey, 1);

  return {
    range,
    timeZone,
    startKey,
    todayKey,
    startDate: getZonedDayBoundary(startKey, timeZone),
    endDate: current,
    todayStart: getZonedDayBoundary(todayKey, timeZone),
    todayEnd: getZonedDayBoundary(nextDayKey, timeZone),
    bucketUnit: range === '90d' ? 'week' : range === '1y' ? 'month' : 'day',
  };
};
