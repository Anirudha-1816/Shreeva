import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Button } from '../Button';

function MoreIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
      <circle cx="3" cy="8" r="1" />
      <circle cx="8" cy="8" r="1" />
      <circle cx="13" cy="8" r="1" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ActionMenu({
  items = [],
  trigger,
  triggerLabel = 'Open menu',
  align = 'right',
  disabled = false,
  className = '',
  triggerClassName = '',
  menuClassName = '',
}) {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const itemRefs = useRef([]);
  const [isOpen, setIsOpen] = useState(false);

  const closeMenu = ({ restoreFocus = false } = {}) => {
    setIsOpen(false);
    if (restoreFocus) window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    const focusFrame = window.requestAnimationFrame(() => {
      itemRefs.current.find((item) => item && !item.disabled)?.focus();
    });
    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) closeMenu();
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu({ restoreFocus: true });
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleMenuKeyDown = (event) => {
    const enabledItems = itemRefs.current.filter((item) => item && !item.disabled);
    const currentIndex = enabledItems.indexOf(document.activeElement);
    let nextIndex = currentIndex;

    if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % enabledItems.length;
    else if (event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + enabledItems.length) % enabledItems.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = enabledItems.length - 1;
    else return;

    event.preventDefault();
    enabledItems[nextIndex]?.focus();
  };

  return (
    <div ref={rootRef} className={`relative inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
        onBlur={(event) => {
          if (event.relatedTarget && !rootRef.current?.contains(event.relatedTarget)) closeMenu();
        }}
        className={`inline-flex h-8 min-w-8 items-center justify-center rounded-[var(--radius-control)] border border-transparent text-[var(--color-muted)] transition-colors hover:border-[var(--color-line)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${triggerClassName}`}
      >
        {trigger || <MoreIcon />}
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={menuRef}
            role="menu"
            initial={{ opacity: 0, y: reducedMotion ? 0 : -3, scale: reducedMotion ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -2, scale: reducedMotion ? 1 : 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.12 }}
            onKeyDown={handleMenuKeyDown}
            className={`absolute top-full z-50 mt-1 min-w-48 rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-popover)] p-1 shadow-xl ${menuClassName} ${
              align === 'left' ? 'left-0' : 'right-0'
            }`}
          >
            {items.map((item, index) => (
              <button
                key={item.id || item.label}
                ref={(element) => { itemRefs.current[index] = element; }}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  closeMenu();
                  item.onSelect?.();
                }}
                className={`flex w-full items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-left text-sm transition-colors hover:bg-[var(--color-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${
                  item.danger ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)]'
                }`}
              >
                {item.icon && <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center">{item.icon}</span>}
                <span>{item.label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function RowMenu({ items, label = 'Row actions', className = '' }) {
  return (
    <ActionMenu
      items={items}
      triggerLabel={label}
      className={className}
      triggerClassName="h-7 min-w-7"
    />
  );
}

export function SplitNewButton({
  label = 'New',
  onClick,
  options = [],
  disabled = false,
  className = '',
}) {
  return (
    <div className={`inline-flex items-stretch ${className}`}>
      <Button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="rounded-r-none"
      >
        {label}
      </Button>
      <ActionMenu
        items={options}
        trigger={<ChevronIcon />}
        triggerLabel={`${label} options`}
        disabled={disabled}
        className="rounded-r-lg border-l border-[var(--color-line)]"
        triggerClassName="h-auto min-w-9 rounded-l-none border-0 px-2 text-[var(--color-text)]"
      />
    </div>
  );
}
