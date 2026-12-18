import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '../Components/Button';

export function ProgressButton({
  pending = false,
  result = null,
  className = '',
  disabled = false,
  children,
  ...props
}) {
  const reducedMotion = useReducedMotion();
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (result !== 'success' && result !== 'error') {
      setFeedback(null);
      return undefined;
    }

    setFeedback(result);
    const timer = window.setTimeout(
      () => setFeedback(null),
      result === 'success' ? 900 : 240
    );
    return () => window.clearTimeout(timer);
  }, [result]);

  const shake = feedback === 'error' && !reducedMotion
    ? { x: [0, -2, 2, -2, 0] }
    : { x: 0 };

  return (
    <motion.span
      className="inline-flex"
      animate={shake}
      transition={{ duration: 0.24, ease: 'easeInOut' }}
    >
      <Button
        {...props}
        disabled={disabled || pending}
        aria-busy={pending}
        className={`relative overflow-hidden ${
          feedback === 'error' ? 'border border-[var(--color-danger)]' : ''
        } ${className}`}
      >
        <span className="relative inline-grid">
          <span className="invisible whitespace-nowrap" aria-hidden="true">{children}</span>
          <motion.span
            className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
            animate={{
              opacity: pending || feedback === 'success' ? 0 : 1,
              y: pending && !reducedMotion ? -8 : 0,
            }}
            transition={{ duration: reducedMotion ? 0 : 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.span>
          {feedback === 'success' && (
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="absolute inset-0 m-auto h-5 w-5"
              fill="none"
            >
              <motion.path
                d="m4 10 4 4 8-8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reducedMotion ? 0 : 0.3 }}
              />
            </svg>
          )}
        </span>
        {pending && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-1/3 bg-white/35"
            initial={false}
            animate={reducedMotion ? { x: '0%' } : { x: ['-110%', '310%'] }}
            transition={reducedMotion
              ? { duration: 0 }
              : { duration: 1.1, ease: 'linear', repeat: Infinity }}
          />
        )}
      </Button>
    </motion.span>
  );
}
