import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Spinner } from '../Spinner';

function PlusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
      <path d="M8 3.25v9.5M3.25 8h9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function InlineAddRow({
  noun = 'task',
  placeholder,
  addLabel,
  ariaLabel,
  addedMessage,
  hint,
  formatErrorMessage,
  onSubmit,
  onError,
  disabled = false,
  className = '',
}) {
  const reducedMotion = useReducedMotion();
  const generatedId = useId();
  const inputRef = useRef(null);
  const triggerRef = useRef(null);
  const submittingRef = useRef(false);
  const announcementTimerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const itemName = noun.trim() || 'item';
  const inputLabel = ariaLabel || `New ${itemName} name`;
  const inputPlaceholder = placeholder || `${itemName[0].toUpperCase()}${itemName.slice(1)} name`;
  const triggerLabel = addLabel || `New ${itemName}`;
  const successMessage = addedMessage || `${itemName[0].toUpperCase()}${itemName.slice(1)} added`;
  const inputId = `inline-add-${generatedId}`;

  useEffect(() => () => {
    if (announcementTimerRef.current) window.clearTimeout(announcementTimerRef.current);
  }, []);

  const openEditor = () => {
    if (disabled || typeof onSubmit !== 'function') return;
    setErrorMessage('');
    setDraft('');
    setIsOpen(true);
  };

  const closeEditor = ({ restoreFocus = false } = {}) => {
    if (submittingRef.current) return;
    setIsOpen(false);
    setDraft('');
    setErrorMessage('');
    if (restoreFocus) window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const announceAdded = () => {
    setAnnouncement('');
    if (announcementTimerRef.current) window.clearTimeout(announcementTimerRef.current);
    announcementTimerRef.current = window.setTimeout(() => {
      setAnnouncement(successMessage);
      announcementTimerRef.current = null;
    }, 0);
  };

  const submitDraft = async ({ continueEditing = false, refocusOnError = false } = {}) => {
    const title = draft.trim();
    if (!title || submittingRef.current || typeof onSubmit !== 'function') return false;

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await onSubmit(title);
      setDraft('');
      announceAdded();
      if (!continueEditing) setIsOpen(false);
      return true;
    } catch (error) {
      const message = formatErrorMessage?.(error)
        || (error instanceof Error && error.message)
        || `Could not add this ${itemName}. Try again.`;
      setErrorMessage(message);
      onError?.(error);
      if (refocusOnError) window.requestAnimationFrame(() => inputRef.current?.focus());
      return false;
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleBlur = (event) => {
    if (event.relatedTarget && event.currentTarget.parentElement?.contains(event.relatedTarget)) return;
    if (!draft.trim()) {
      closeEditor();
      return;
    }
    submitDraft({ continueEditing: false });
  };

  return (
    <div className={className}>
      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.div
            key="inline-add-editor"
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: 46,
              opacity: isSubmitting ? 0.58 : 1,
              x: errorMessage && !reducedMotion ? [0, -3, 3, -2, 0] : 0,
            }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={`overflow-hidden ${
              errorMessage
                ? 'rounded-[var(--radius-control)] border border-[var(--color-danger)] bg-[var(--color-danger)]/5'
                : 'border-b border-[var(--color-line)]'
            }`}
            onBlur={handleBlur}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                closeEditor({ restoreFocus: true });
              } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submitDraft({ continueEditing: true, refocusOnError: true });
              }
            }}
            aria-busy={isSubmitting}
          >
            <label htmlFor={inputId} className="sr-only">
              {inputLabel}
            </label>
            <div className="flex h-[46px] items-center gap-2 px-3">
              <span aria-hidden="true" className="text-[var(--color-muted)]">
                <PlusIcon />
              </span>
              {isSubmitting && (
                <span className="inline-flex items-center gap-2 text-xs text-[var(--color-muted)]" role="status">
                  <Spinner label={`Adding ${itemName}`} />
                  Adding…
                </span>
              )}
              <input
                ref={inputRef}
                id={inputId}
                autoFocus
                type="text"
                value={draft}
                placeholder={inputPlaceholder}
                aria-label={inputLabel}
                aria-invalid={Boolean(errorMessage)}
                disabled={disabled}
                readOnly={isSubmitting}
                className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] focus-visible:ring-0 disabled:opacity-70"
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
              />
            </div>
          </motion.div>
        ) : (
          <motion.button
            key="inline-add-trigger"
            ref={triggerRef}
            type="button"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 46, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            disabled={disabled || typeof onSubmit !== 'function'}
            aria-label={`Add ${itemName}`}
            onClick={openEditor}
            className="group flex w-full items-center gap-2 overflow-hidden rounded-[var(--radius-control)] px-3 text-left text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
          >
            <PlusIcon />
            <span>{triggerLabel}</span>
          </motion.button>
        )}
      </AnimatePresence>
      {errorMessage && (
        <motion.p
          role="alert"
          className="px-3 py-1 text-xs text-[var(--color-danger)]"
        >
          {errorMessage}
        </motion.p>
      )}
      {isSubmitting && <span className="sr-only" role="status" aria-live="polite">Adding {itemName}…</span>}
      {!errorMessage && hint && (
        <p className="px-3 py-1 text-xs text-[var(--color-muted)]">{hint}</p>
      )}
      <span className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</span>
    </div>
  );
}
