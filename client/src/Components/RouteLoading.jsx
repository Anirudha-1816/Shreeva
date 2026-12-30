import { Spinner } from './Spinner';

export function RouteLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 sm:p-8" role="status" aria-busy="true">
      <div className="flex items-center gap-3 text-sm text-[var(--color-muted)]">
        <Spinner label="Loading page" />
        Loading page…
      </div>
      <div className="h-8 w-2/5 animate-pulse rounded bg-[var(--color-surface-2)] motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] motion-reduce:animate-none" />
      <div className="h-48 animate-pulse rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] motion-reduce:animate-none" />
    </div>
  );
}
