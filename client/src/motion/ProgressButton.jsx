import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '../Components/Button';

export function ProgressButton({
  pending = false,
  result = null,
  className = '',
  disabled = false,
  pendingText = 'Saving…',
  successText = 'Saved',
  errorText = 'Could not save',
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
        disabled={disabled}
        pending={pending}
        pendingText={pendingText}
        result={feedback}
        successText={successText}
        errorText={errorText}
        className={className}
      >
        {children}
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
