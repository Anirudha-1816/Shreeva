export const sumValues = (rows = [], field = 'value') => (
  rows.reduce((total, row) => total + (Number(row[field]) || 0), 0)
);

export const displayBodyWeight = (kilograms, units) => (
  Number.isFinite(kilograms)
    ? Number((kilograms * (units === 'imperial' ? 2.20462 : 1)).toFixed(1))
    : null
);

export const getPlausibleBodyWeightRows = (rows = []) => {
  const valid = [];
  const outliers = [];

  for (const row of rows) {
    const kilograms = Number(row?.weight);
    if (!Number.isFinite(kilograms)) continue;
    if (kilograms >= 30 && kilograms <= 300) valid.push(row);
    else outliers.push(row);
  }

  return { valid, outliers };
};

export const displayBodyMeasurement = (centimeters, units) => (
  Number.isFinite(centimeters)
    ? Number((centimeters / (units === 'imperial' ? 2.54 : 1)).toFixed(1))
    : null
);

export const hasPositiveValue = (rows = [], field = 'value') => (
  rows.some((row) => Number(row[field]) > 0)
);

export const formatPeriodLabel = (key, bucketUnit) => {
  const dateKey = bucketUnit === 'month' ? `${key}-01` : key;
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return key;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    ...(bucketUnit === 'month' ? { year: '2-digit' } : { day: 'numeric' }),
    timeZone: 'UTC',
  }).format(date);
};

export const getHabitHeatmapCells = (days = []) => {
  if (!days.length) return [];
  const firstDay = new Date(`${days[0].key}T12:00:00.000Z`).getUTCDay();
  return [
    ...Array.from({ length: firstDay }, (_, index) => ({
      key: `padding-${index}`,
      count: 0,
      isPadding: true,
    })),
    ...days.map((day) => ({ ...day, isPadding: false })),
  ];
};

export const getDominantLabel = (items = [], labelKey = 'name', valueKey = 'value') => {
  const largest = items.reduce((best, item) => (
    !best || Number(item[valueKey]) > Number(best[valueKey]) ? item : best
  ), null);
  return largest ? largest[labelKey] : null;
};
