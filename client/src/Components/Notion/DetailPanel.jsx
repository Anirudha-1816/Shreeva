import { useId, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDialogFocus } from '../useDialogFocus';

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
      <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function DetailPanel({
  open,
  title = 'Details',
  onClose,
  children,
  footer,
  headerActions,
  initialFocusRef,
  className = '',
  panelClassName = '',
  presentation = 'side',
}) {
  const reducedMotion = useReducedMotion();
  const titleId = useId();
  const isModal = presentation === 'modal';
  const closeButtonRef = useRef(null);
  const panelRef = useDialogFocus(
    open,
    onClose,
    initialFocusRef || (isModal ? closeButtonRef : undefined)
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="detail-panel-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.16 }}
          className={
            isModal
              ? `fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 ${className}`
              : `fixed inset-0 z-[100] flex justify-end bg-black/45 ${className}`
          }
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose?.();
          }}
        >
          <motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={isModal
              ? { opacity: 0, scale: reducedMotion ? 1 : 0.98 }
              : { x: reducedMotion ? 0 : '100%' }}
            animate={isModal ? { opacity: 1, scale: 1 } : { x: 0 }}
            exit={isModal
              ? { opacity: 0, scale: reducedMotion ? 1 : 0.98 }
              : { x: reducedMotion ? 0 : '100%' }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={
              isModal
                ? `flex h-full w-full flex-col border border-[var(--color-line)] bg-[var(--color-ink)] pt-[env(safe-area-inset-top)] shadow-2xl sm:h-[85vh] sm:max-h-[85vh] sm:max-w-[600px] sm:rounded-[var(--radius-popover)] ${panelClassName}`
                : `flex h-full w-full flex-col border-l border-[var(--color-line)] bg-[var(--color-ink)] pt-[env(safe-area-inset-top)] shadow-2xl md:max-w-[560px] ${panelClassName}`
            }
          >
            <header className="flex min-h-12 items-center justify-between gap-3 border-b border-[var(--color-line)] px-4">
              <h2 id={titleId} className="min-w-0 truncate text-sm font-semibold text-[var(--color-text)]">
                {title}
              </h2>
              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label="Close details"
                  onClick={onClose}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-[var(--color-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] motion-reduce:transition-none"
                >
                  <CloseIcon />
                </button>
              </div>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
              {children}
            </div>
            {footer && (
              <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--color-line)] px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
                {footer}
              </footer>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
