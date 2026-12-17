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
