import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Spinner } from '../Components/Spinner';

export function HoldButton({
  onConfirm,
  holdMs = 900,
  label = 'Hold to remove',
  ariaLabel = 'Press and hold to remove photo',
  disabled = false,
  pending = false,
  pendingText = 'Saving…',
  className = '',
}) {
  const reducedMotion = useReducedMotion();
  const timeoutRef = useRef(null);
  const confirmationTimeoutRef = useRef(null);
  const holdingRef = useRef(false);
  const confirmedRef = useRef(false);
  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const stopHolding = () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    holdingRef.current = false;
    setHolding(false);
  };

  const startHolding = () => {
    if (disabled || holdingRef.current || confirmedRef.current) return;
    holdingRef.current = true;
    confirmedRef.current = false;
    setHolding(true);
    timeoutRef.current = window.setTimeout(() => {
      holdingRef.current = false;
      confirmedRef.current = true;
      timeoutRef.current = null;
      setHolding(false);
      setConfirmed(true);
      onConfirm();
      confirmationTimeoutRef.current = window.setTimeout(() => {
        confirmedRef.current = false;
        setConfirmed(false);
        confirmationTimeoutRef.current = null;
      }, reducedMotion ? 0 : 150);
    }, holdMs);
  };

  useEffect(() => () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    if (confirmationTimeoutRef.current) window.clearTimeout(confirmationTimeoutRef.current);
  }, []);

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={`relative isolate inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-md border border-[var(--color-line)] px-3 py-2 text-sm text-[var(--color-text)] select-none touch-none disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      onPointerDown={(event) => {
        if (event.button !== 0 && event.pointerType !== 'touch') return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        startHolding();
      }}
      onPointerUp={stopHolding}
      onPointerCancel={stopHolding}
      onLostPointerCapture={stopHolding}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (![' ', 'Enter'].includes(event.key) || event.repeat) return;
        event.preventDefault();
        startHolding();
      }}
      onKeyUp={(event) => {
        if ([' ', 'Enter'].includes(event.key)) {
          event.preventDefault();
          stopHolding();
        }
      }}
      onBlur={stopHolding}
      onClick={(event) => event.preventDefault()}
    >
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 -z-10 origin-left bg-[var(--color-danger)]/35"
        initial={false}
        animate={{ scaleX: holding ? 1 : 0 }}
        transition={{ duration: holding ? holdMs / 1000 : 0.2, ease: 'linear' }}
      />
      <motion.span
        className="relative block"
        animate={{ scale: confirmed && !reducedMotion ? [1.03, 1] : 1 }}
        transition={{ duration: 0.15 }}
      >
        {pending ? <><Spinner label={pendingText} />{pendingText}</>
          : holding ? `Keep holding to ${label.replace(/^Hold to /, '')}` : label}
      </motion.span>
    </button>
  );
}
