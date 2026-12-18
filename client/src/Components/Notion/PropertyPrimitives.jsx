import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export function PropertyCell({
  label,
  value,
  placeholder = 'Set value',
  icon: Icon,
  buttonRef,
  onClick,
  ariaLabel,
  expanded,
  disabled = false,
  className = '',
}) {
  const content = value ?? <span className="text-[var(--color-faint)]">{placeholder}</span>;
  const cellContent = (
    <>
      {Icon && <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--color-muted)]" />}
      <span className="min-w-0 truncate">{content}</span>
    </>
  );
  const sharedClassName = `group inline-flex min-h-8 max-w-full items-center gap-2 rounded-[var(--radius-control)] px-2 text-left text-sm text-[var(--color-text)] ${className}`;

  if (!onClick) {
    return <span className={sharedClassName}>{cellContent}</span>;
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={ariaLabel || (label
        ? `${label}: ${typeof value === 'string' || typeof value === 'number' ? value : placeholder}`
        : undefined)}
      aria-haspopup="dialog"
      aria-expanded={Boolean(expanded)}
      disabled={disabled}
      onClick={onClick}
      className={`${sharedClassName} transition-colors hover:bg-[var(--color-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none`}
    >
      {cellContent}
    </button>
  );
}

export function PropertyPopover({
  open,
  onClose,
  anchorRef,
  label = 'Edit property',
  children,
  className = '',
}) {
  const reducedMotion = useReducedMotion();
  const popoverRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const [position, setPosition] = useState(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const anchor = anchorRef?.current;
      const popover = popoverRef.current;
      if (!anchor || !popover) return;

      const anchorRect = anchor.getBoundingClientRect();
      const popoverRect = popover.getBoundingClientRect();
      const margin = 8;
      const left = Math.max(
        margin,
        Math.min(anchorRect.left, window.innerWidth - popoverRect.width - margin)
      );
      const fitsBelow = anchorRect.bottom + popoverRect.height + margin <= window.innerHeight;
      const top = fitsBelow
        ? anchorRect.bottom + margin
        : Math.max(margin, anchorRect.top - popoverRect.height - margin);

      setPosition({ left, top });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return undefined;

    const focusFrame = window.requestAnimationFrame(() => {
      const focusable = popoverRef.current?.querySelector(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      focusable?.focus();
    });
    const handlePointerDown = (event) => {
      if (popoverRef.current?.contains(event.target) || anchorRef?.current?.contains(event.target)) return;
      onCloseRef.current?.();
    };
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onCloseRef.current?.();
      window.requestAnimationFrame(() => anchorRef?.current?.focus());
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, anchorRef]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        ref={popoverRef}
        role="dialog"
        aria-label={label}
        initial={{ opacity: 0, y: reducedMotion ? 0 : -3, scale: reducedMotion ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reducedMotion ? 0 : -2, scale: reducedMotion ? 1 : 0.98 }}
        transition={{ duration: reducedMotion ? 0 : 0.12 }}
        style={{
          position: 'fixed',
          left: position?.left ?? 8,
          top: position?.top ?? 8,
          visibility: position ? 'visible' : 'hidden',
        }}
        className={`z-[110] max-h-[min(80vh,36rem)] w-max max-w-[calc(100vw-16px)] overflow-auto rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-popover)] p-3 shadow-xl ${className}`}
      >
        {children}
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

export function PropertyList({ children, className = '' }) {
  return (
    <dl className={`divide-y divide-[var(--color-line)] ${className}`}>
      {children}
    </dl>
  );
}

export function PropertyRow({ label, icon: Icon, children, className = '' }) {
  return (
    <div className={`grid grid-cols-[minmax(7rem,0.8fr)_minmax(0,1.2fr)] items-center gap-3 py-2.5 ${className}`}>
      <dt className="flex min-w-0 items-center gap-2 text-sm text-[var(--color-muted)]">
        {Icon && <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />}
        <span className="truncate">{label}</span>
      </dt>
      <dd className="min-w-0 text-sm text-[var(--color-text)]">{children}</dd>
    </div>
  );
}

export function NotionTable({ children, className = '', tableClassName = '' }) {
  return (
    <div className={`notion-table-scroll w-full overflow-x-auto ${className}`}>
      <table className={`notion-mobile-sticky-first-column w-full border-collapse text-left text-sm ${tableClassName}`}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ columns = [], className = '' }) {
  return (
    <thead className={className}>
      <tr className="border-b border-[var(--color-line)]">
        {columns.map((column) => {
          const Icon = column.icon;
          return (
            <th
              key={column.id || column.label}
              scope="col"
              className={`whitespace-nowrap px-3 py-2 text-xs font-medium text-[var(--color-muted)] ${column.className || ''}`}
            >
              <span className="inline-flex items-center gap-1.5">
                {Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5" />}
                {column.label}
              </span>
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

export function CountFooter({ count, columnCount = 1, label = 'COUNT', className = '' }) {
  return (
    <tfoot className={className}>
      <tr className="border-t border-[var(--color-line)]">
        <td colSpan={columnCount} className="px-3 py-2 text-xs font-medium tracking-wide text-[var(--color-faint)]">
          {label} {count}
        </td>
      </tr>
    </tfoot>
  );
}

export function CompactEmptyState({
  message,
  actionText,
  onAction,
  disabled = false,
  className = '',
}) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 px-4 py-8 text-center ${className}`}>
      {message && <p className="text-sm text-[var(--color-muted)]">{message}</p>}
      {actionText && onAction && (
        <button
          type="button"
          disabled={disabled}
          onClick={onAction}
          className="rounded-[var(--radius-control)] px-3 py-1.5 text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
        >
          {actionText}
        </button>
      )}
    </div>
  );
}
