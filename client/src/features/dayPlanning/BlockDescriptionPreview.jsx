import { getBlockDescriptionSummary } from './blockDescriptionUtils';

export function BlockDescriptionPreview({ description }) {
  if (!description?.content?.length) return null;
  const { firstLine, checked, total } = getBlockDescriptionSummary(description);
  if (!firstLine && !total) return null;
  const complete = total > 0 && checked >= total;
  const percent = total > 0 ? Math.min(100, (checked / total) * 100) : 0;

  // Spans only, so the preview stays valid inside a clickable card or button.
  return (
    <span className="mt-1.5 flex w-full min-w-0 items-center gap-3 text-xs leading-5 text-[var(--color-muted)]">
      {firstLine && <span dir="auto" className="min-w-0 flex-1 truncate">{firstLine}</span>}
      {total > 0 && (
        <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
          <span aria-hidden="true" className="h-1 w-8 overflow-hidden rounded-full bg-[var(--color-line)]">
            <span className="block h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${percent}%` }} />
          </span>
          {complete && <span aria-hidden="true" className="text-[var(--color-accent)]">✓</span>}
          <span>{checked}/{total}<span className="sr-only"> checked</span></span>
        </span>
      )}
    </span>
  );
}