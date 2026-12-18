import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Button } from '../../Components/Button';
import { prepareBodyMetricPhoto } from './prepareBodyMetricPhoto';

const ACCEPTED_FILE_TYPES = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';

export default function BodyMetricPhotoField({ file, onChange, disabled = false }) {
  const inputRef = useRef(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuItemRefs = useRef([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [coarsePointer, setCoarsePointer] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(pointer: coarse)');
    const updatePointerMode = () => setCoarsePointer(mediaQuery.matches);
    updatePointerMode();
    mediaQuery.addEventListener?.('change', updatePointerMode);
    return () => mediaQuery.removeEventListener?.('change', updatePointerMode);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;

    menuItemRefs.current[0]?.focus();
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setMenuOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  const selectFile = async (selectedFile) => {
    if (!selectedFile) return;
    setError('');
    setIsPreparing(true);
    try {
      onChange(await prepareBodyMetricPhoto(selectedFile));
    } catch (prepareError) {
      setError(prepareError.message || 'This photo could not be prepared. Please try another image.');
    } finally {
      setIsPreparing(false);
    }
  };

  const openFilePicker = (useCamera) => {
    setMenuOpen(false);
    if (!inputRef.current) return;
    if (useCamera) inputRef.current.setAttribute('capture', 'environment');
    else inputRef.current.removeAttribute('capture');
    inputRef.current.click();
  };

  const handleFileInput = (event) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    void selectFile(selectedFile);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || isPreparing) return;
    void selectFile(event.dataTransfer.files?.[0]);
  };

  const menu = (
    <AnimatePresence>
      {menuOpen && (
        <motion.div
          role="menu"
          aria-label="Choose a photo"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.98 }}
          transition={{ duration: reducedMotion ? 0 : 0.14, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: 'top left' }}
          className="absolute left-0 top-full z-30 mt-2 min-w-52 rounded-lg border border-[var(--color-line)] bg-[var(--color-popover)] p-1 shadow-xl"
          onKeyDown={(event) => {
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const items = menuItemRefs.current.filter(Boolean);
            const currentIndex = items.indexOf(document.activeElement);
            const nextIndex = event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? items.length - 1
                : (currentIndex + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            items[nextIndex]?.focus();
          }}
        >
          {coarsePointer ? (
            <>
              <button
                ref={(element) => { menuItemRefs.current[0] = element; }}
                type="button"
                role="menuitem"
                className="w-full rounded-md px-3 py-2 text-left text-sm text-white hover:bg-[var(--color-hover)]"
                onClick={() => openFilePicker(true)}
              >
                Take photo
              </button>
              <button
                ref={(element) => { menuItemRefs.current[1] = element; }}
                type="button"
                role="menuitem"
                className="w-full rounded-md px-3 py-2 text-left text-sm text-white hover:bg-[var(--color-hover)]"
                onClick={() => openFilePicker(false)}
              >
                Choose from gallery
              </button>
            </>
          ) : (
            <button
              ref={(element) => { menuItemRefs.current[0] = element; }}
              type="button"
              role="menuitem"
              className="w-full rounded-md px-3 py-2 text-left text-sm text-white hover:bg-[var(--color-hover)]"
              onClick={() => openFilePicker(false)}
            >
              Choose file
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const pickerTrigger = (
    <div className="relative inline-flex">
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled || isPreparing}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
        className="min-h-9"
      >
        {!file && (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mr-2 h-4 w-4">
            <path d="M7 5.5 8.2 4h3.6L13 5.5h2.5A1.5 1.5 0 0 1 17 7v7.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5V7a1.5 1.5 0 0 1 1.5-1.5H7Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="10" cy="10.5" r="2.5" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        )}
        {file ? 'Replace' : 'Add photo (optional)'}
      </Button>
      {menu}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`rounded-lg border p-3 transition-colors motion-reduce:transition-none ${
        isDragging
          ? 'border-[var(--color-accent)] bg-[var(--color-active)]'
          : 'border-dashed border-[var(--color-line)]'
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled && !isPreparing) setIsDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_FILE_TYPES}
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose a progress photo"
        onChange={handleFileInput}
        disabled={disabled || isPreparing}
      />

      {!file && pickerTrigger}
      <p className="mt-1 text-xs text-[var(--color-muted)]">Only you can see your photos.</p>
      {!coarsePointer && (
        <p className="mt-1 text-xs text-[var(--color-muted)]">Or drop a photo here.</p>
      )}
      {isPreparing && (
        <p role="status" className="mt-2 text-xs text-[var(--color-muted)]">Preparing photo…</p>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-[var(--color-danger)]">{error}</p>}

      {file && previewUrl && (
        <div className="mt-3 max-w-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] p-2">
          <div className="aspect-[4/3] overflow-hidden rounded-md bg-black/10">
            <img
              src={previewUrl}
              alt="Preview of the selected progress photo"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <span className="min-w-0 truncate text-xs text-[var(--color-muted)]">
              {Math.max(1, Math.round(file.size / 1024))} KB · prepared for private upload
            </span>
            <div className="flex items-center gap-1">
              {pickerTrigger}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || isPreparing}
                onClick={() => {
                  setError('');
                  onChange(null);
                }}
                className="min-h-9"
              >
                Remove
              </Button>
            </div>
          </div>
        </div>
      )}
      {isDragging && !disabled && (
        <p className="mt-2 text-xs text-[var(--color-muted)]">Drop one photo to prepare it.</p>
      )}
    </div>
  );
}
