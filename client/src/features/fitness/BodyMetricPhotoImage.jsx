import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { fitnessApi } from '../../api';

export default function BodyMetricPhotoImage({
  metricId,
  alt,
  className = '',
  onClick,
  interactiveLabel,
  ariaPressed,
  layoutId,
  eager = false,
}) {
  const containerRef = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(eager);
  const [photoUrl, setPhotoUrl] = useState('');
  const [error, setError] = useState(false);
  const [requestNumber, setRequestNumber] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (eager || !containerRef.current || !('IntersectionObserver' in window)) {
      setShouldLoad(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setShouldLoad(true);
      observer.disconnect();
    }, { rootMargin: '160px' });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [eager]);

  useEffect(() => {
    if (!shouldLoad) return undefined;
    let active = true;
    let objectUrl;
    const controller = new AbortController();
    setError(false);
    setPhotoUrl('');
    fitnessApi.getBodyMetricPhotoBlob(metricId, { signal: controller.signal })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPhotoUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [metricId, requestNumber, shouldLoad]);

  const image = photoUrl && !error ? (
    <motion.img
      src={photoUrl}
      alt={onClick ? '' : alt}
      loading={eager ? 'eager' : 'lazy'}
      className="h-full w-full object-cover"
      layoutId={reducedMotion ? undefined : layoutId}
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={reducedMotion
        ? { opacity: { duration: 0.1 } }
        : {
          opacity: { duration: 0.18 },
          layout: { type: 'spring', stiffness: 500, damping: 30, mass: 0.8 },
        }}
    />
  ) : (
    <div
      role={onClick ? undefined : 'img'}
      aria-label={onClick ? undefined : alt}
      aria-hidden={onClick ? 'true' : undefined}
      className="h-full w-full animate-pulse bg-[var(--color-hover)] motion-reduce:animate-none"
    />
  );

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-[var(--color-surface-2)] ${className}`}
    >
      {error ? (
        <div className="flex h-full w-full items-center justify-center text-xs text-[var(--color-muted)]">
          <span role="status" className="sr-only">Photo unavailable.</span>
          <button
            type="button"
            aria-label="Photo unavailable. Retry loading photo."
            title="Retry loading photo"
            onClick={() => setRequestNumber((number) => number + 1)}
            className="grid h-full w-full place-items-center rounded focus-visible:outline"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
              <path d="M16 8a6 6 0 0 0-10.2-3.8L4 6M4 3v3h3m-3 6a6 6 0 0 0 10.2 3.8L16 14m0 3v-3h-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      ) : onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-label={interactiveLabel || alt}
          aria-pressed={ariaPressed}
          className="block h-full w-full focus-visible:outline"
        >
          {image}
        </button>
      ) : image}
    </div>
  );
}
