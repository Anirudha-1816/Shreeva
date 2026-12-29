import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { Card } from '../../Components/Card';
import { EmptyState } from '../../Components/EmptyState';
import { Input } from '../../Components/Input';
import { DetailPanel } from '../../Components/Notion';
import { HoldButton } from '../../motion/HoldButton';
import { ProgressButton } from '../../motion/ProgressButton';
import BodyMetricPhotoField from './BodyMetricPhotoField';
import BodyMetricPhotoImage from './BodyMetricPhotoImage';
import BodyMetricPhotoViewer from './BodyMetricPhotoViewer';

const RANGE_DAYS = {
  '7D': 7,
  '30D': 30,
  '90D': 90,
  All: 36500,
};
const MEASUREMENT_KEYS = ['chest', 'waist', 'hips', 'arms', 'legs'];
const MEASUREMENT_LABELS = {
  chest: 'Chest',
  waist: 'Waist',
  hips: 'Hips',
  arms: 'Arms',
  legs: 'Legs',
};
const formatDate = (date, options = {}) => new Date(date).toLocaleDateString(undefined, options);
const formatMonth = (date) => new Date(date).toLocaleDateString(undefined, {
  year: 'numeric',
  month: 'long',
});
const toMetricId = (id) => String(id);
const getDateRange = (range) => {
  if (range === 'All') return null;
  const start = new Date();
  start.setDate(start.getDate() - RANGE_DAYS[range]);
  return start;
};

const displayWeightValue = (weight, isImperial) => {
  if (weight === null || weight === undefined || !Number.isFinite(Number(weight))) return null;
  const value = Number(weight) * (isImperial ? 2.20462 : 1);
  return Number(value.toFixed(1));
};

const displayMeasurementValue = (value, isImperial) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
  return Number((Number(value) / (isImperial ? 2.54 : 1)).toFixed(1));
};

const toStoredWeight = (weight, isImperial) => (
  Number(weight) / (isImperial ? 2.20462 : 1)
);
const toStoredMeasurement = (value, isImperial) => (
  Number(value) * (isImperial ? 2.54 : 1)
);

function CountUp({ value, suffix = '', prefix = '', decimals = 1 }) {
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion) {
      setShown(value);
      return undefined;
    }

    let frameId;
    const startedAt = performance.now();
    const initial = 0;
    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / 600);
      const eased = 1 - ((1 - progress) ** 3);
      setShown(initial + ((value - initial) * eased));
      if (progress < 1) frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [reducedMotion, value]);

  return (
    <span className="tabular-nums">
      {prefix}{Number(shown).toFixed(decimals)}{suffix}
    </span>
  );
}

function MetricTrendChart({ entries, unit }) {
  const [focusedPoint, setFocusedPoint] = useState(null);
  const weights = entries.filter((entry) => (
    entry.weight !== null
    && entry.weight !== undefined
    && Number.isFinite(Number(entry.weight))
  ));
  if (weights.length < 2) {
    return (
      <div className="flex min-h-56 items-center justify-center rounded-lg border border-[var(--color-line)] p-6 text-center">
        <p className="max-w-sm text-sm text-[var(--color-muted)]">
          Log another weight entry to see your trend here.
        </p>
      </div>
    );
  }

  const chronological = [...weights].sort((a, b) => new Date(a.date) - new Date(b.date));
  const values = chronological.map((entry) => displayWeightValue(entry.weight, unit === 'lb'));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(0.5, max - min);
  const width = 800;
  const height = 260;
  const padding = { top: 24, right: 24, bottom: 42, left: 56 };
  const x = (index) => padding.left
    + ((width - padding.left - padding.right) * index / (chronological.length - 1));
  const y = (value) => padding.top
    + ((height - padding.top - padding.bottom) * (max - value + spread * 0.1) / (spread * 1.2));
  const points = chronological.map((entry, index) => ({
    entry,
    value: values[index],
    x: x(index),
    y: y(values[index]),
  }));
  const line = points.map((point, index) => (
    `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
  )).join(' ');
  const selected = focusedPoint === null ? null : points[focusedPoint];

  return (
    <div className="relative overflow-hidden rounded-lg border border-[var(--color-line)] p-3 sm:p-5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={`Body weight trend with ${points.length} entries`}
        className="h-auto w-full"
      >
        {[0, 0.5, 1].map((fraction) => {
          const value = max - spread * fraction;
          const lineY = padding.top + ((height - padding.top - padding.bottom) * fraction);
          return (
            <g key={fraction}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={lineY}
                y2={lineY}
                stroke="var(--color-line)"
                strokeDasharray={fraction === 1 ? undefined : '3 6'}
              />
              <text
                x={padding.left - 10}
                y={lineY + 4}
                textAnchor="end"
                fill="var(--color-muted)"
                fontSize="12"
              >
                {value.toFixed(1)}
              </text>
            </g>
          );
        })}
        <path
          d={line}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((point, index) => (
          <circle
            key={toMetricId(point.entry._id)}
            cx={point.x}
            cy={point.y}
            r={focusedPoint === index ? 7 : 5}
            fill="var(--color-accent)"
            stroke="var(--color-ink)"
            strokeWidth="2"
            tabIndex={0}
            role="button"
            aria-label={`${formatDate(point.entry.date)}: ${point.value} ${unit}`}
            onFocus={() => setFocusedPoint(index)}
            onBlur={() => setFocusedPoint(null)}
            onMouseEnter={() => setFocusedPoint(index)}
            onMouseLeave={(event) => {
              if (document.activeElement !== event.currentTarget) setFocusedPoint(null);
            }}
            onClick={() => setFocusedPoint(index)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setFocusedPoint(index);
              }
            }}
          />
        ))}
        <text
          x={padding.left}
          y={height - 10}
          fill="var(--color-muted)"
          fontSize="12"
        >
          {formatDate(chronological[0].date, { month: 'short', day: 'numeric' })}
        </text>
        <text
          x={width - padding.right}
          y={height - 10}
          textAnchor="end"
          fill="var(--color-muted)"
          fontSize="12"
        >
          {formatDate(chronological[chronological.length - 1].date, { month: 'short', day: 'numeric' })}
        </text>
      </svg>
      {selected && (
        <div
          role="status"
          className="absolute left-1/2 top-3 -translate-x-1/2 rounded-md border border-[var(--color-line)] bg-[var(--color-popover)] px-3 py-2 text-center text-xs shadow-lg"
        >
          <span className="block text-[var(--color-muted)]">{formatDate(selected.entry.date)}</span>
          <span className="font-medium text-white">{selected.value} {unit}</span>
        </div>
      )}
    </div>
  );
}

function PhotoUploadDialog({ metric, onClose, onUpload, unit, displayWeight }) {
  const dialogRef = useCallback((element) => {
    if (element) element.focus();
  }, []);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !uploading) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...document.querySelectorAll(
        '[role="dialog"] button:not([disabled]), [role="dialog"] input:not([disabled])'
      )];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, uploading]);

  const handleUpload = async () => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      await onUpload(metric._id, file);
      setSuccess(true);
      onClose();
    } catch (uploadError) {
      setError(getApiErrorMessage(uploadError, 'Could not upload the photo. Try again.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !uploading) onClose();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="body-photo-dialog-title"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-popover)] p-4 sm:p-5"
      >
        <div>
          <h2 id="body-photo-dialog-title" className="text-lg font-semibold text-white">
            {metric.hasPhoto ? 'Replace private photo' : 'Add a private photo'}
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {formatDate(metric.date)} · {displayWeight(metric.weight)} {unit}. Only you can see your photos.
          </p>
        </div>
        <BodyMetricPhotoField file={file} onChange={setFile} disabled={uploading} />
        {error && <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" disabled={uploading} onClick={onClose}>Cancel</Button>
          <ProgressButton
            type="button"
            pending={uploading}
            result={success ? 'success' : error ? 'error' : null}
            disabled={!file}
            onClick={handleUpload}
          >
            Upload photo
          </ProgressButton>
        </div>
      </section>
    </div>
  );
}

function MetricRowMenu({
  hasPhoto,
  onEdit,
  onViewPhoto,
  onAddPhoto,
  onReplacePhoto,
  onRemovePhoto,
  removingPhoto,
}) {
  const detailsRef = useRef(null);
  const runAction = (action) => {
    detailsRef.current?.removeAttribute('open');
    detailsRef.current?.querySelector('summary')?.focus();
    action();
  };
  return (
    <details ref={detailsRef} className="relative">
      <summary
        aria-label="Measurement actions"
        className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-md text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-white focus-visible:outline"
      >
        <span aria-hidden="true">···</span>
      </summary>
      <div
        className="absolute right-0 top-full z-20 mt-1 min-w-44 rounded-lg border border-[var(--color-line)] bg-[var(--color-popover)] p-1 shadow-xl"
      >
        <button
          type="button"
          className="min-h-11 w-full rounded-md px-3 py-2.5 text-left text-xs text-white hover:bg-[var(--color-hover)]"
          onClick={() => runAction(onEdit)}
        >
          Edit measurement
        </button>
        <button
          type="button"
          className="min-h-11 w-full rounded-md px-3 py-2.5 text-left text-xs text-white hover:bg-[var(--color-hover)]"
          onClick={() => runAction(hasPhoto ? onViewPhoto : onAddPhoto)}
        >
          {hasPhoto ? 'View photo' : 'Add photo'}
        </button>
        {hasPhoto && (
          <>
            <button
              type="button"
              className="min-h-11 w-full rounded-md px-3 py-2.5 text-left text-xs text-white hover:bg-[var(--color-hover)]"
              onClick={() => runAction(onReplacePhoto)}
            >
              Replace photo
            </button>
            <div className="border-t border-[var(--color-line)] p-1">
              <HoldButton
                onConfirm={() => {
                  detailsRef.current?.removeAttribute('open');
                  onRemovePhoto();
                }}
                disabled={removingPhoto}
                label="Hold to remove photo"
                className="w-full border-0 text-left text-xs"
              />
            </div>
          </>
        )}
      </div>
    </details>
  );
}

export default function BodyMetricsView({
  units = 'metric',
  active = true,
  logRequest = 0,
}) {
  const queryClient = useQueryClient();
  const isImperial = units === 'imperial';
  const unit = isImperial ? 'lb' : 'kg';
  const lengthUnit = isImperial ? 'in' : 'cm';
  const [view, setView] = useState('overview');
  const [range, setRange] = useState('30D');
  const [logWeight, setLogWeight] = useState('');
  const [logNotes, setLogNotes] = useState('');
  const [logPhoto, setLogPhoto] = useState(null);
  const [editingMetric, setEditingMetric] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editError, setEditError] = useState('');
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [hasPhotoFilter, setHasPhotoFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [activeViewerId, setActiveViewerId] = useState(null);
  const viewerReturnFocusRef = useRef(null);
  const [uploadMetric, setUploadMetric] = useState(null);
  const [hidePhotos, setHidePhotos] = useState(() => {
    try {
      return window.localStorage.getItem('bodyMetricPhotosHidden') === 'true';
    } catch {
      return false;
    }
  });
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [pendingPhotoUploads, setPendingPhotoUploads] = useState([]);
  const [saveResult, setSaveResult] = useState(null);
  const [notice, setNotice] = useState('');
  const reducedMotion = useReducedMotion();
  const handledLogRequest = useRef(logRequest);

  useEffect(() => {
    if (!active || handledLogRequest.current === logRequest) return;
    handledLogRequest.current = logRequest;
    setView('log');
    setShowQuickLog(true);
  }, [active, logRequest]);

  const {
    data: metrics = [],
    isPending: metricsPending,
    error: metricsError,
    refetch: refetchMetrics,
  } = useQuery({
    queryKey: ['fitness', 'metrics', 36500],
    queryFn: ({ signal }) => fitnessApi.getBodyMetrics(36500, { signal }),
    enabled: active,
  });
  const {
    data: photos = [],
    isPending: photosPending,
    error: photosError,
    refetch: refetchPhotos,
  } = useQuery({
    queryKey: ['fitness', 'metric-photos'],
    queryFn: ({ signal }) => fitnessApi.getBodyMetricPhotos({ signal }),
    enabled: active && (view === 'overview' || view === 'log' || view === 'photos'),
  });
  const photoIds = useMemo(
    () => new Set(photos.map((photo) => toMetricId(photo.metricId))),
    [photos]
  );
  const photosById = useMemo(
    () => new Map(photos.map((photo) => [toMetricId(photo.metricId), photo])),
    [photos]
  );

  const invalidateMetrics = () => {
    queryClient.invalidateQueries({ queryKey: ['fitness', 'metrics'] });
    queryClient.invalidateQueries({ queryKey: ['fitness', 'metric-photos'] });
  };

  const recordMetricMutation = useMutation({
    mutationFn: (data) => fitnessApi.recordBodyMetric(data),
    onSuccess: invalidateMetrics,
  });
  const updateMetricMutation = useMutation({
    mutationFn: ({ metricId, data }) => fitnessApi.updateBodyMetric(metricId, data),
    onSuccess: invalidateMetrics,
  });
  const uploadPhotoMutation = useMutation({
    mutationFn: ({ metricId, file }) => fitnessApi.uploadBodyMetricPhoto(metricId, file),
    onSuccess: invalidateMetrics,
  });
  const removePhotoMutation = useMutation({
    mutationFn: (metricId) => fitnessApi.removeBodyMetricPhoto(metricId),
    onSuccess: (_result, metricId) => {
      const currentPhotos = queryClient.getQueryData(['fitness', 'metric-photos']) || [];
      const remainingPhotos = currentPhotos.filter(
        (photo) => toMetricId(photo.metricId) !== toMetricId(metricId)
      );
      if (activeViewerId === toMetricId(metricId)) {
        const nextPhoto = remainingPhotos[Math.min(activeViewerIndex, remainingPhotos.length - 1)];
        setActiveViewerId(nextPhoto ? toMetricId(nextPhoto.metricId) : null);
      }
      queryClient.setQueryData(['fitness', 'metric-photos'], remainingPhotos);
      queryClient.invalidateQueries({ queryKey: ['fitness', 'metrics'] });
    },
  });

  const activeViewerIndex = photos.findIndex(
    (photo) => toMetricId(photo.metricId) === activeViewerId
  );
  const activeViewerPhoto = activeViewerIndex >= 0 ? photos[activeViewerIndex] : null;

  const openMetricEditor = (metric) => {
    setEditingMetric(metric);
    setEditDraft({
      date: new Date(metric.date).toISOString().slice(0, 10),
      weight: metric.weight == null ? '' : String(displayWeightValue(metric.weight, isImperial)),
      ...Object.fromEntries(MEASUREMENT_KEYS.map((key) => [
        key,
        metric[key] == null ? '' : String(displayMeasurementValue(metric[key], isImperial)),
      ])),
      notes: metric.notes || '',
    });
    setEditError('');
  };

  const handleSaveEditedMetric = async (event) => {
    event.preventDefault();
    if (!editingMetric || !editDraft) return;
    const enteredValues = [editDraft.weight, ...MEASUREMENT_KEYS.map((key) => editDraft[key])];
    if (!enteredValues.some((value) => value.trim())) {
      setEditError('Enter at least one body measurement.');
      return;
    }

    const data = {
      date: editDraft.date,
      notes: editDraft.notes.trim(),
      ...(editDraft.weight.trim() ? { weight: toStoredWeight(editDraft.weight, isImperial) } : {}),
      ...Object.fromEntries(MEASUREMENT_KEYS
        .filter((key) => editDraft[key].trim())
        .map((key) => [key, toStoredMeasurement(editDraft[key], isImperial)])),
    };

    try {
      await updateMetricMutation.mutateAsync({ metricId: editingMetric._id, data });
      setEditingMetric(null);
      setEditDraft(null);
      setEditError('');
      setNotice('Measurement updated.');
    } catch (error) {
      setEditError(getApiErrorMessage(error, 'Could not update this measurement.'));
    }
  };

  const handleSaveMetric = async (event) => {
    event.preventDefault();
    if (!logWeight || recordMetricMutation.isPending) return;
    setNotice('');
    setSaveResult(null);
    try {
      const metric = await recordMetricMutation.mutateAsync({
        weight: toStoredWeight(logWeight, isImperial),
        notes: logNotes,
      });
      setLogWeight('');
      setLogNotes('');
      setLogPhoto(null);
      setShowQuickLog(false);
      if (logPhoto && !metric?._id) {
        setNotice('Your measurement is saved, but the photo could not be attached because its entry ID was missing.');
        setSaveResult('error');
      } else if (logPhoto) {
        try {
          await uploadPhotoMutation.mutateAsync({ metricId: metric._id, file: logPhoto });
          setNotice('Measurement and photo saved.');
          setSaveResult('success');
        } catch {
          setPendingPhotoUploads((current) => [
            ...current,
            { metricId: metric._id, file: logPhoto, weight: metric.weight },
          ]);
          setNotice('Your measurement is saved. The photo did not upload; retry it below.');
          setSaveResult('error');
        }
      } else {
        setNotice('Measurement saved.');
        setSaveResult('success');
      }
    } catch (error) {
      setNotice(getApiErrorMessage(error, 'Could not save your measurement. Please try again.'));
      setSaveResult('error');
    }
  };

  const visibleMetrics = useMemo(() => {
    const filtered = metrics.filter((metric) => {
      const entryHasPhoto = photoIds.has(toMetricId(metric._id));
      if (hasPhotoFilter === 'with-photo' && !entryHasPhoto) return false;
      if (hasPhotoFilter === 'without-photo' && entryHasPhoto) return false;
      return true;
    });
    return [...filtered].sort((a, b) => (
      (new Date(a.date) - new Date(b.date)) * (sortOrder === 'newest' ? -1 : 1)
    ));
  }, [hasPhotoFilter, metrics, photoIds, sortOrder]);

  const rangeStart = getDateRange(range);
  const rangeMetrics = metrics.filter((metric) => (
    !rangeStart || new Date(metric.date) >= rangeStart
  ));
  const rangeWeights = [...rangeMetrics]
    .filter((metric) => (
      metric.weight !== null
      && metric.weight !== undefined
      && Number.isFinite(Number(metric.weight))
    ))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const currentWeight = metrics.find((metric) => (
    metric.weight !== null
    && metric.weight !== undefined
    && Number.isFinite(Number(metric.weight))
  ))?.weight;
  const weightChange = rangeWeights.length > 1
    ? Number(rangeWeights[rangeWeights.length - 1].weight) - Number(rangeWeights[0].weight)
    : null;
  const latestMetrics = MEASUREMENT_KEYS.map((key) => {
    const metric = metrics.find((entry) => entry[key] !== undefined && entry[key] !== null);
    return metric ? { key, value: metric[key] } : null;
  }).filter(Boolean);

  const latestPhoto = photos[0];
  const groupedPhotos = useMemo(() => {
    const groups = new Map();
    photos.forEach((photo) => {
      const month = formatMonth(photo.date);
      if (!groups.has(month)) groups.set(month, []);
      groups.get(month).push(photo);
    });
    return [...groups.entries()];
  }, [photos]);

  const openViewer = useCallback((metricId) => {
    viewerReturnFocusRef.current = document.activeElement;
    setActiveViewerId(toMetricId(metricId));
  }, []);
  const closeViewer = useCallback(() => {
    setActiveViewerId(null);
    requestAnimationFrame(() => viewerReturnFocusRef.current?.focus());
  }, []);
  const changeViewerMetricId = useCallback((metricId) => {
    setActiveViewerId(toMetricId(metricId));
  }, []);
  const changeViewerIndex = useCallback((index) => {
    const photo = photos[index];
    if (photo) setActiveViewerId(toMetricId(photo.metricId));
  }, [photos]);

  const setPhotosHidden = (hidden) => {
    setHidePhotos(hidden);
    try {
      window.localStorage.setItem('bodyMetricPhotosHidden', String(hidden));
    } catch {
      setNotice('This browser could not remember the photo privacy setting.');
    }
  };

  const toggleCompare = () => {
    if (compareMode) {
      setCompareMode(false);
      return;
    }
    if (photos.length < 2) return;
    setCompareIds([
      toMetricId(photos[photos.length - 1].metricId),
      toMetricId(photos[0].metricId),
    ]);
    setCompareMode(true);
  };

  const updateCompareIds = (metricId) => {
    setCompareIds((current) => {
      const id = toMetricId(metricId);
      if (current.includes(id)) return current.filter((value) => value !== id);
      if (current.length < 2) return [...current, id];
      return [current[1], id];
    });
  };

  const handleUpload = async (metricId, file) => (
    uploadPhotoMutation.mutateAsync({ metricId, file })
  );
  const handleRemove = async (metricId) => {
    await removePhotoMutation.mutateAsync(metricId);
  };
  const handleRemoveFromLog = async (metricId) => {
    try {
      await handleRemove(metricId);
      setNotice('Photo removed.');
    } catch (error) {
      setNotice(getApiErrorMessage(error, 'Could not remove the photo. Try again.'));
    }
  };

  const renderMeasurement = (key, value) => {
    const converted = displayMeasurementValue(value, isImperial);
    return converted === null ? '—' : `${converted} ${lengthUnit}`;
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-white">Body metrics</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            A private place to record measurements and personal progress.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Body metrics views"
          className="flex rounded-lg border border-[var(--color-line)] p-1"
          onKeyDown={(event) => {
            if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
            const currentIndex = tabs.indexOf(document.activeElement);
            const nextIndex = event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? tabs.length - 1
                : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
            const nextTab = tabs[nextIndex];
            if (!nextTab) return;
            setView(nextTab.dataset.view);
            nextTab.focus();
          }}
        >
          {[
            ['overview', 'Overview'],
            ['log', 'Log'],
            ['photos', 'Photos'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`body-metrics-tab-${value}`}
              data-view={value}
              tabIndex={view === value ? 0 : -1}
              aria-selected={view === value}
              aria-controls="body-metrics-panel"
              onClick={() => setView(value)}
              className={`relative rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline ${
                view === value
                  ? 'text-white'
                  : 'text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-white'
              }`}
            >
              {view === value && (
                reducedMotion ? (
                  <span aria-hidden="true" className="absolute inset-0 rounded-md bg-[var(--color-active)]" />
                ) : (
                  <motion.span
                    aria-hidden="true"
                    layoutId="body-metrics-active-tab"
                    className="absolute inset-0 rounded-md bg-[var(--color-active)]"
                    transition={{ type: 'spring', stiffness: 500, damping: 30, mass: 0.8 }}
                  />
                )
              )}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {notice && <p role="status" className="text-sm text-[var(--color-muted)]">{notice}</p>}

      {pendingPhotoUploads.length > 0 && (
        <section className="space-y-2" aria-label="Photos waiting to upload" aria-live="polite">
          {pendingPhotoUploads.map((upload) => (
            <div
              key={upload.metricId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-line)] p-3"
            >
              <p className="text-sm text-[var(--color-muted)]">
                Measurement saved at {displayWeightValue(upload.weight, isImperial)} {unit}. Photo upload is still pending.
              </p>
              <ProgressButton
                type="button"
                size="sm"
                pending={uploadPhotoMutation.isPending
                  && uploadPhotoMutation.variables?.metricId === upload.metricId}
                result={uploadPhotoMutation.isError
                  && uploadPhotoMutation.variables?.metricId === upload.metricId
                  ? 'error'
                  : uploadPhotoMutation.isSuccess
                    && uploadPhotoMutation.variables?.metricId === upload.metricId
                    ? 'success'
                    : null}
                disabled={uploadPhotoMutation.isPending}
                onClick={async () => {
                  try {
                    await uploadPhotoMutation.mutateAsync(upload);
                    setPendingPhotoUploads((current) => current.filter(
                      (pending) => pending.metricId !== upload.metricId
                    ));
                    setNotice('Photo saved. Your measurement was already saved.');
                  } catch (error) {
                    setNotice(getApiErrorMessage(error, 'Could not upload the photo. Try again.'));
                  }
                }}
              >
                Retry photo
              </ProgressButton>
            </div>
          ))}
        </section>
      )}

      {(metricsError || photosError) && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-line)] p-4">
          <p className="text-sm text-[var(--color-muted)]">
            {getApiErrorMessage(metricsError || photosError, 'Could not load your body metrics. Please try again.')}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              if (metricsError) refetchMetrics();
              if (photosError) refetchPhotos();
            }}
          >
            Try again
          </Button>
        </div>
      )}

      <div
        id="body-metrics-panel"
        role="tabpanel"
        aria-labelledby={`body-metrics-tab-${view}`}
        tabIndex={0}
        className="max-h-[min(55dvh,42rem)] overflow-y-auto overscroll-y-contain pr-1 outline-none"
      >
      {view === 'overview' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--color-muted)]">Summary range</p>
            <div role="group" aria-label="Trend range" className="flex gap-1 rounded-lg border border-[var(--color-line)] p-1">
              {Object.keys(RANGE_DAYS).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={range === value}
                  onClick={() => setRange(value)}
                  className={`rounded-md px-3 py-1.5 text-xs focus-visible:outline ${
                    range === value
                      ? 'bg-[var(--color-active)] text-white'
                      : 'text-[var(--color-muted)] hover:bg-[var(--color-hover)]'
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          {metricsPending ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 + MEASUREMENT_KEYS.length }, (_, index) => (
                <div
                  key={index}
                  className="h-24 animate-pulse rounded-lg border border-[var(--color-line)] bg-[var(--color-hover)] motion-reduce:animate-none"
                />
              ))}
            </div>
          ) : metrics.length === 0 ? (
            <EmptyState
              title="No measurements yet"
              description="Log your first weight to see your progress here."
              actionText="+ Log your first weight"
              onAction={() => {
                setView('log');
                setShowQuickLog(true);
              }}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Card className="p-4">
                <p className="text-xs text-[var(--color-muted)]">Current weight</p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {currentWeight === undefined
                    ? '—'
                    : <CountUp value={displayWeightValue(currentWeight, isImperial)} suffix={` ${unit}`} />}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-[var(--color-muted)]">Change in range</p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {weightChange === null ? '—' : (
                    <CountUp
                      value={Math.abs(displayWeightValue(weightChange, isImperial))}
                      prefix={weightChange > 0 ? '+' : weightChange < 0 ? '−' : ''}
                      suffix={` ${unit}`}
                    />
                  )}
                </p>
              </Card>
              {latestMetrics.map(({ key, value }) => (
                <Card key={key} className="p-4">
                  <p className="text-xs text-[var(--color-muted)]">{MEASUREMENT_LABELS[key]}</p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    <CountUp value={displayMeasurementValue(value, isImperial)} suffix={` ${lengthUnit}`} />
                  </p>
                </Card>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-medium text-white">Weight trend</h3>
              <span className="text-xs text-[var(--color-muted)]">{unit}</span>
            </div>
            {metricsPending ? (
              <div className="h-64 animate-pulse rounded-lg border border-[var(--color-line)] bg-[var(--color-hover)] motion-reduce:animate-none" />
            ) : (
              <MetricTrendChart
                entries={rangeWeights.map((entry) => ({
                  ...entry,
                  weight: Number(entry.weight),
                }))}
                unit={unit}
              />
            )}
          </div>

          {latestPhoto && (
            <Card className="grid gap-4 p-4 sm:grid-cols-[minmax(0,240px)_1fr] sm:items-center">
              <BodyMetricPhotoImage
                metricId={latestPhoto.metricId}
                alt={`Latest progress photo from ${formatDate(latestPhoto.date)}`}
                interactiveLabel={`View latest photo from ${formatDate(latestPhoto.date)}`}
                onClick={() => openViewer(latestPhoto.metricId)}
                eager
                className={`aspect-[4/3] rounded-lg focus-visible:outline ${
                  hidePhotos ? 'blur-lg' : ''
                }`}
              />
              <div>
                <p className="text-xs text-[var(--color-muted)]">Latest photo</p>
                <p className="mt-1 text-lg font-medium text-white">{formatDate(latestPhoto.date)}</p>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  {displayWeightValue(latestPhoto.weight, isImperial)} {unit}
                </p>
                <button
                  type="button"
                  onClick={() => setView('photos')}
                  className="mt-3 text-sm text-[var(--color-accent)] hover:underline focus-visible:outline"
                >
                  View all photos
                </button>
              </div>
            </Card>
          )}
        </div>
      )}

      {view === 'log' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <label className="space-y-1 text-xs text-[var(--color-muted)]">
                <span>Photo filter</span>
                <select
                  value={hasPhotoFilter}
                  onChange={(event) => setHasPhotoFilter(event.target.value)}
                  className="block min-h-9 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-sm text-white focus-visible:outline"
                >
                  <option value="all">All entries</option>
                  <option value="with-photo">Has photo</option>
                  <option value="without-photo">No photo</option>
                </select>
              </label>
              <label className="space-y-1 text-xs text-[var(--color-muted)]">
                <span>Sort by date</span>
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  className="block min-h-9 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-sm text-white focus-visible:outline"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </label>
            </div>
            <Button
              type="button"
              variant="accent"
              onClick={() => setShowQuickLog((shown) => !shown)}
            >
              {showQuickLog ? 'Close log form' : '+ Log weight'}
            </Button>
          </div>

          {showQuickLog && (
            <div className="mb-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-active)] p-3">
              <form onSubmit={handleSaveMetric} className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-[minmax(120px,180px)_minmax(150px,1fr)_auto]">
                  <Input
                    type="number"
                    min={isImperial ? '22.1' : '10'}
                    max={isImperial ? '1102' : '500'}
                    step="0.1"
                    label={`Weight (${unit})`}
                    value={logWeight}
                    onChange={(event) => setLogWeight(event.target.value)}
                    required
                  />
                  <Input
                    label="Notes (optional)"
                    value={logNotes}
                    onChange={(event) => setLogNotes(event.target.value)}
                  />
                  <div className="flex items-end">
                    <ProgressButton
                      type="submit"
                      size="sm"
                      pending={recordMetricMutation.isPending || uploadPhotoMutation.isPending}
                      result={saveResult}
                      disabled={!logWeight}
                      className="w-full"
                    >
                      Save
                    </ProgressButton>
                  </div>
                </div>
                <BodyMetricPhotoField file={logPhoto} onChange={setLogPhoto} disabled={recordMetricMutation.isPending} />
              </form>
            </div>
          )}

          <div className="space-y-2 sm:hidden">
            {metricsPending || (hasPhotoFilter !== 'all' && photosPending) ? (
              Array.from({ length: 4 }, (_, index) => (
                <Card key={`mobile-skeleton-${index}`} className="h-28 animate-pulse motion-reduce:animate-none" />
              ))
            ) : visibleMetrics.length === 0 ? (
              <div className="rounded-lg border border-[var(--color-line)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
                {metrics.length === 0 ? 'No entries yet. Log your first weight.' : 'No entries match this photo filter.'}
              </div>
            ) : visibleMetrics.map((metric) => {
              const metricId = toMetricId(metric._id);
              const hasPhoto = photoIds.has(metricId);
              const dateLabel = formatDate(metric.date, { year: 'numeric', month: 'short', day: 'numeric' });
              return (
                <Card key={metricId} className="space-y-3 p-3">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-white">{dateLabel}</h3>
                      <p className="mt-1 text-sm text-[var(--color-muted)]">
                        Weight: {displayWeightValue(metric.weight, isImperial) ?? '—'} {unit}
                      </p>
                    </div>
                    {hasPhoto && (
                      <BodyMetricPhotoImage
                        metricId={metricId}
                        alt={`Progress photo from ${dateLabel}`}
                        interactiveLabel={`View photo from ${dateLabel}`}
                        onClick={() => openViewer(metricId)}
                        className={`h-12 w-12 shrink-0 rounded-md focus-visible:outline ${
                          hidePhotos ? 'blur-md' : ''
                        }`}
                      />
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-3 border-t border-[var(--color-line)] pt-3">
                    {MEASUREMENT_KEYS.map((key) => (
                      <div key={key} className="min-w-0">
                        <dt className="text-xs text-[var(--color-muted)]">{MEASUREMENT_LABELS[key]}</dt>
                        <dd className="mt-0.5 text-sm text-white">{renderMeasurement(key, metric[key])}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex justify-end border-t border-[var(--color-line)] pt-2">
                    <MetricRowMenu
                      hasPhoto={hasPhoto}
                      onEdit={() => openMetricEditor(metric)}
                      onViewPhoto={() => openViewer(metricId)}
                      onAddPhoto={() => setUploadMetric({ ...metric, hasPhoto: false })}
                      onReplacePhoto={() => setUploadMetric({ ...metric, hasPhoto: true })}
                      onRemovePhoto={() => handleRemoveFromLog(metricId)}
                      removingPhoto={removePhotoMutation.isPending}
                    />
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto rounded-lg border border-[var(--color-line)] sm:block">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="bg-[var(--color-surface)]">
                <tr className="text-xs text-[var(--color-muted)]">
                  <th scope="col" className="px-3 py-3 font-medium">Date</th>
                  <th scope="col" className="px-3 py-3 font-medium">Weight</th>
                  {MEASUREMENT_KEYS.map((key) => (
                    <th key={key} scope="col" className="whitespace-nowrap px-3 py-3 font-medium">
                      {MEASUREMENT_LABELS[key]} ({lengthUnit})
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-3 font-medium">Photo</th>
                  <th scope="col" className="px-3 py-3 font-medium"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {metricsPending || (hasPhotoFilter !== 'all' && photosPending) ? (
                  Array.from({ length: 4 }, (_, index) => (
                    <tr key={`skeleton-${index}`} className="border-t border-[var(--color-line)]">
                      {Array.from({ length: 9 }, (_unused, cell) => (
                        <td key={cell} className="px-3 py-4">
                          <span className="block h-4 animate-pulse rounded bg-[var(--color-hover)] motion-reduce:animate-none" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : visibleMetrics.length === 0 ? (
                  <tr className="border-t border-[var(--color-line)]">
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-[var(--color-muted)]">
                      {metrics.length === 0 ? 'No entries yet. Log your first weight.' : 'No entries match this photo filter.'}
                    </td>
                  </tr>
                ) : visibleMetrics.map((metric, index) => {
                  const metricId = toMetricId(metric._id);
                  const hasPhoto = photoIds.has(metricId);
                  return (
                    <motion.tr
                      key={metricId}
                      initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: reducedMotion ? 0.1 : 0.15,
                        delay: reducedMotion ? 0 : Math.min(index, 8) * 0.02,
                      }}
                      className="border-t border-[var(--color-line)] transition-colors hover:bg-[var(--color-hover)] motion-reduce:transition-none"
                    >
                      <td className="whitespace-nowrap px-3 py-3 text-sm font-medium text-white">
                        {formatDate(metric.date, { year: 'numeric', month: 'short', day: 'numeric' })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-sm text-white">
                        {displayWeightValue(metric.weight, isImperial) ?? '—'} {unit}
                      </td>
                      {MEASUREMENT_KEYS.map((key) => (
                        <td key={key} className="whitespace-nowrap px-3 py-3 text-sm text-[var(--color-muted)]">
                          {renderMeasurement(key, metric[key])}
                        </td>
                      ))}
                      <td className="px-3 py-2">
                        {hasPhoto ? (
                          <BodyMetricPhotoImage
                            metricId={metricId}
                            alt={`Progress photo from ${formatDate(metric.date)}`}
                            interactiveLabel={`View photo from ${formatDate(metric.date)}`}
                            onClick={() => openViewer(metricId)}
                            className={`h-10 w-10 rounded-md focus-visible:outline ${
                              hidePhotos ? 'blur-md' : ''
                            }`}
                            layoutId={`body-metric-photo-${metricId}`}
                          />
                        ) : (
                          <span className="text-xs text-[var(--color-muted)]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <MetricRowMenu
                          hasPhoto={hasPhoto}
                          onEdit={() => openMetricEditor(metric)}
                          onViewPhoto={() => openViewer(metricId)}
                          onAddPhoto={() => setUploadMetric({ ...metric, hasPhoto: false })}
                          onReplacePhoto={() => setUploadMetric({ ...metric, hasPhoto: true })}
                          onRemovePhoto={() => handleRemoveFromLog(metricId)}
                          removingPhoto={removePhotoMutation.isPending}
                        />
                      </td>
                    </motion.tr>
                  );
                })}
                {!showQuickLog && (
                  <tr className="border-t border-[var(--color-line)]">
                    <td colSpan={9} className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => setShowQuickLog(true)}
                        className="text-sm text-[var(--color-muted)] hover:text-white focus-visible:outline"
                      >
                        + Log weight
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-[var(--color-line)] bg-[var(--color-surface)]">
                  <td colSpan={9} className="px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                    Count {visibleMetrics.length}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {view === 'photos' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--color-muted)]">
              {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-9 items-center gap-2 rounded-md border border-[var(--color-line)] px-3 text-sm text-[var(--color-muted)]">
                <input
                  type="checkbox"
                  checked={hidePhotos}
                  onChange={(event) => setPhotosHidden(event.target.checked)}
                  className="accent-[var(--color-accent)]"
                />
                Hide photos
              </label>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={photos.length < 2}
                aria-pressed={compareMode}
                onClick={toggleCompare}
              >
                {compareMode ? 'Close compare' : 'Compare'}
              </Button>
            </div>
          </div>

          {photosPending ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="space-y-2">
                  <div className="aspect-[4/3] animate-pulse rounded-lg border border-[var(--color-line)] bg-[var(--color-hover)] motion-reduce:animate-none" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--color-hover)] motion-reduce:animate-none" />
                </div>
              ))}
            </div>
          ) : photos.length === 0 ? (
            <EmptyState
              title="No progress photos yet"
              description="Add an optional photo when you log a body metric."
              actionText="+ Log your first weight"
              onAction={() => setView('log')}
            />
          ) : (
            <div className="space-y-7">
              {compareMode && (
                <div className="space-y-3 rounded-lg border border-[var(--color-line)] p-4">
                  <div>
                    <h3 className="font-medium text-white">Compare photos</h3>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">Choose two photos. The first and latest are selected by default.</p>
                  </div>
                  {compareIds.length === 2 && (
                    <div className="grid gap-3 md:grid-cols-2">
                      {compareIds.map((id) => {
                        const photo = photosById.get(id);
                        if (!photo) return null;
                        const other = photosById.get(compareIds.find((candidate) => candidate !== id));
                        const difference = Number(photo.weight) - Number(other?.weight);
                        return (
                          <div key={id} className="rounded-lg border border-[var(--color-line)] p-3">
                            <BodyMetricPhotoImage
                              metricId={photo.metricId}
                              alt={`Comparison photo from ${formatDate(photo.date)}`}
                              className={`aspect-[4/3] rounded-md ${hidePhotos ? 'blur-xl' : ''}`}
                            />
                            <p className="mt-2 text-sm text-white">{formatDate(photo.date)}</p>
                            <p className="text-xs text-[var(--color-muted)]">
                              {displayWeightValue(photo.weight, isImperial)} {unit}
                              {Number.isFinite(difference) && (
                                <> · Difference from other selection: {difference > 0 ? '+' : ''}{displayWeightValue(difference, isImperial)} {unit}</>
                              )}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {groupedPhotos.map(([month, monthPhotos]) => (
                <section key={month} className="space-y-3">
                  <h3 className="text-sm font-medium text-[var(--color-muted)]">{month}</h3>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                    {monthPhotos.map((photo) => {
                      const id = toMetricId(photo.metricId);
                      const selected = compareIds.includes(id);
                      return (
                        <article key={id} className="group min-w-0">
                          <div className="relative">
                            <BodyMetricPhotoImage
                              metricId={photo.metricId}
                              alt={`Progress photo from ${formatDate(photo.date)}`}
                              interactiveLabel={compareMode
                                ? `${selected ? 'Unselect' : 'Select'} photo from ${formatDate(photo.date)} for comparison`
                                : `Open photo from ${formatDate(photo.date)}`}
                              ariaPressed={compareMode ? selected : undefined}
                              onClick={() => compareMode ? updateCompareIds(id) : openViewer(id)}
                              className={`aspect-[4/3] w-full rounded-lg border border-[var(--color-line)] focus-visible:outline ${
                                hidePhotos ? 'blur-xl' : ''
                              } ${
                                reducedMotion ? '' : 'transition-transform duration-200 group-hover:scale-[1.02]'
                              }`}
                              layoutId={`body-metric-photo-${id}`}
                            />
                            {compareMode && (
                              <span className="pointer-events-none absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full border border-white/60 bg-black/50 text-xs text-white">
                                {selected ? compareIds.indexOf(id) + 1 : ''}
                              </span>
                            )}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium text-white">
                            {formatDate(photo.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                          <p className="text-xs text-[var(--color-muted)]">
                            {displayWeightValue(photo.weight, isImperial)} {unit}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
      </div>

      <AnimatePresence>
        {activeViewerPhoto && activeViewerIndex >= 0 && (
          <BodyMetricPhotoViewer
            key="body-metric-photo-viewer"
            photos={photos}
            activeIndex={activeViewerIndex}
            onChangeIndex={changeViewerIndex}
            onChangeMetricId={changeViewerMetricId}
            onClose={closeViewer}
            unit={unit}
            displayWeight={(value) => displayWeightValue(value, isImperial)}
            displayMeasurement={(value) => displayMeasurementValue(value, isImperial)}
            onReplace={handleUpload}
            onRemove={handleRemove}
            hidePhotos={hidePhotos}
          />
        )}
      </AnimatePresence>

      <DetailPanel
        open={Boolean(editingMetric)}
        title="Edit measurement"
        onClose={() => {
          setEditingMetric(null);
          setEditDraft(null);
          setEditError('');
        }}
        footer={(
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditingMetric(null);
                setEditDraft(null);
                setEditError('');
              }}
            >
              Cancel
            </Button>
            <ProgressButton
              type="submit"
              form="body-metric-edit-form"
              pending={updateMetricMutation.isPending}
              disabled={!editDraft}
            >
              Save changes
            </ProgressButton>
          </>
        )}
      >
        {editDraft && (
          <form id="body-metric-edit-form" onSubmit={handleSaveEditedMetric} className="space-y-4">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-[var(--color-text)]">Date</span>
              <input
                type="date"
                value={editDraft.date}
                onChange={(event) => setEditDraft((current) => ({ ...current, date: event.target.value }))}
                className="w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
                required
              />
            </label>
            <Input
              type="number"
              min={isImperial ? '22.1' : '10'}
              max={isImperial ? '1102' : '500'}
              step="0.1"
              label={`Weight (${unit})`}
              value={editDraft.weight}
              onChange={(event) => setEditDraft((current) => ({ ...current, weight: event.target.value }))}
            />
            <div className="grid grid-cols-2 gap-3">
              {MEASUREMENT_KEYS.map((key) => (
                <Input
                  key={key}
                  type="number"
                  min="0.1"
                  step="0.1"
                  label={`${MEASUREMENT_LABELS[key]} (${lengthUnit})`}
                  value={editDraft[key]}
                  onChange={(event) => setEditDraft((current) => ({ ...current, [key]: event.target.value }))}
                />
              ))}
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium text-[var(--color-text)]">Notes</span>
              <textarea
                value={editDraft.notes}
                onChange={(event) => setEditDraft((current) => ({ ...current, notes: event.target.value }))}
                rows={3}
                className="w-full resize-y rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </label>
            {editError && <p role="alert" className="text-sm text-[var(--color-danger)]">{editError}</p>}
          </form>
        )}
      </DetailPanel>

      {uploadMetric && (
        <PhotoUploadDialog
          metric={uploadMetric}
          onClose={() => setUploadMetric(null)}
          onUpload={handleUpload}
          unit={unit}
          displayWeight={(value) => displayWeightValue(value, isImperial)}
        />
      )}
    </section>
  );
}
