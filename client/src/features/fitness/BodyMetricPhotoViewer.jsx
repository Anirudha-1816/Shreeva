import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { getApiErrorMessage } from '../../api/response';
import { HoldButton } from '../../motion/HoldButton';
import { ProgressButton } from '../../motion/ProgressButton';
import BodyMetricPhotoField from './BodyMetricPhotoField';
import BodyMetricPhotoImage from './BodyMetricPhotoImage';

const formatDate = (date) => new Date(date).toLocaleDateString(undefined, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

export default function BodyMetricPhotoViewer({
  photos,
  activeIndex,
  onChangeIndex,
  onChangeMetricId,
  onClose,
  unit,
  displayWeight,
  displayMeasurement,
  onReplace,
  onRemove,
  hidePhotos,
}) {
  const dialogRef = useRef(null);
  const touchStartRef = useRef(null);
  const [replacementFile, setReplacementFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [operationError, setOperationError] = useState('');
  const [operationNotice, setOperationNotice] = useState('');
  const reducedMotion = useReducedMotion();
  const photo = photos[activeIndex];

  useEffect(() => {
    dialogRef.current?.focus();
    const handleKeyDown = (event) => {
      if (!dialogRef.current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'Tab') {
        const focusable = [...dialogRef.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
      } else if (event.key === 'ArrowRight' && activeIndex < photos.length - 1) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return;
        event.preventDefault();
        onChangeIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft' && activeIndex > 0) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return;
        event.preventDefault();
        onChangeIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, onChangeIndex, onClose, photos.length]);

  useEffect(() => {
    setReplacementFile(null);
    setOperationError('');
    setOperationNotice('');
  }, [photo?.metricId]);

  if (!photo) return null;

  const handleReplace = async () => {
    if (!replacementFile) return;
    setOperationError('');
    setOperationNotice('');
    setUploading(true);
    try {
      await onReplace(photo.metricId, replacementFile);
      setReplacementFile(null);
      setOperationNotice('Photo replaced.');
    } catch (error) {
      setOperationError(getApiErrorMessage(error, 'Could not replace the photo. Try again.'));
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    const remainingPhotos = photos.filter(
      (entry) => String(entry.metricId) !== String(photo.metricId)
    );
    setOperationError('');
    setOperationNotice('');
    setRemoving(true);
    try {
      await onRemove(photo.metricId);
      const nextPhoto = remainingPhotos[Math.min(activeIndex, remainingPhotos.length - 1)];
      if (nextPhoto) onChangeMetricId(nextPhoto.metricId);
      else onClose();
    } catch (error) {
      setOperationError(getApiErrorMessage(error, 'Could not remove the photo. Try again.'));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <motion.div
        className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-3 sm:p-6"
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0.1 : 0.18 }}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <motion.section
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`Progress photo from ${formatDate(photo.date)}`}
          className="grid max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-popover)] outline-none lg:grid-cols-[minmax(0,1fr)_320px]"
          initial={reducedMotion ? false : { scale: 0.98, y: 8 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.99 }}
          transition={{ duration: reducedMotion ? 0.1 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          onTouchStart={(event) => {
            touchStartRef.current = event.touches[0]?.clientX;
          }}
          onTouchEnd={(event) => {
            if (touchStartRef.current === null) return;
            const delta = event.changedTouches[0]?.clientX - touchStartRef.current;
            touchStartRef.current = null;
            if (delta < -50 && activeIndex < photos.length - 1) onChangeIndex(activeIndex + 1);
            if (delta > 50 && activeIndex > 0) onChangeIndex(activeIndex - 1);
          }}
        >
          <div className="relative flex min-h-64 items-center justify-center bg-black/20 p-3 sm:min-h-[60vh] sm:p-6">
            <BodyMetricPhotoImage
              metricId={photo.metricId}
              alt={`Progress photo from ${formatDate(photo.date)}`}
              layoutId={`body-metric-photo-${photo.metricId}`}
              eager
              className={`aspect-[4/3] w-full max-w-3xl rounded-lg ${
                hidePhotos ? 'blur-xl' : ''
              }`}
            />
            {activeIndex > 0 && (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => onChangeIndex(activeIndex - 1)}
                className="absolute left-5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/50 text-white hover:bg-black/70"
              >
                <span aria-hidden="true">←</span>
              </button>
            )}
            {activeIndex < photos.length - 1 && (
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => onChangeIndex(activeIndex + 1)}
                className="absolute right-5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/50 text-white hover:bg-black/70"
              >
                <span aria-hidden="true">→</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Close photo viewer"
              onClick={onClose}
              className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-black/50 text-white hover:bg-black/70"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            <div>
              <p className="text-sm text-[var(--color-muted)]">{formatDate(photo.date)}</p>
              <h2 className="mt-1 text-xl font-semibold text-white">
                {displayWeight(photo.weight) ?? '—'} {unit}
              </h2>
              {['chest', 'waist', 'hips', 'arms', 'legs'].map((key) => (
                photo[key] !== undefined && photo[key] !== null && (
                  <p key={key} className="mt-1 text-xs capitalize text-[var(--color-muted)]">
                    {key}: {displayMeasurement(photo[key])} {unit === 'lb' ? 'in' : 'cm'}
                  </p>
                )
              ))}
              <p className="mt-2 text-xs text-[var(--color-muted)]">
                Photo {activeIndex + 1} of {photos.length}
              </p>
            </div>

            {operationNotice && <p role="status" className="text-sm text-[var(--color-muted)]">{operationNotice}</p>}
            {operationError && <p role="alert" className="text-sm text-[var(--color-danger)]">{operationError}</p>}

            <div className="space-y-3 border-t border-[var(--color-line)] pt-4">
              <p className="text-sm font-medium text-white">Replace photo</p>
              <BodyMetricPhotoField
                file={replacementFile}
                onChange={setReplacementFile}
                disabled={uploading || removing}
              />
              {replacementFile && (
                <ProgressButton
                  type="button"
                  size="sm"
                  pending={uploading}
                  result={operationNotice === 'Photo replaced.' ? 'success' : operationError ? 'error' : null}
                  disabled={removing}
                  onClick={handleReplace}
                >
                  Save replacement
                </ProgressButton>
              )}
              <HoldButton
                onConfirm={handleRemove}
                disabled={uploading || removing}
                label={removing ? 'Removing…' : 'Hold to remove photo'}
                className="w-full"
              />
            </div>
          </div>
        </motion.section>
    </motion.div>
  );
}
