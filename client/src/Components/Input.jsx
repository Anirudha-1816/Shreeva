export function Input({ as: Element = 'input', label, error, className = "", children, ...props }) {
  const controlProps = {
    className: `w-full bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-[var(--color-faint)] focus:outline-none focus:border-white transition-all ${
      error ? "border-[var(--color-danger)]" : ""
    } ${className}`,
    ...props,
  };

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label className="block text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider">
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