import { useId } from 'react';

export function Input({ as: Element = 'input', label, error, className = "", children, ...props }) {
  const generatedId = useId();
  const controlId = props.id || generatedId;
  const controlProps = {
    id: controlId,
    className: `min-h-11 w-full touch-manipulation rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-base text-[var(--color-text)] placeholder-[var(--color-faint)] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] transition-all motion-reduce:transition-none sm:text-sm ${
      error ? "border-[var(--color-danger)]" : ""
    } ${className}`,
    ...props,
  };

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={controlId} className="block text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider">
          {label}
        </label>
      )}
      {Element === 'input' ? (
        <input {...controlProps} />
      ) : (
        <Element {...controlProps}>{children}</Element>
      )}
      {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
    </div>
  );
}