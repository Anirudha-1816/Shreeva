import { Spinner } from "./Spinner";

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  pending = false,
  pendingText = "Saving…",
  result = null,
  successText = "Done",
  errorText = "Could not save",
  ...props
}) {
  const baseStyles = "inline-flex items-center justify-center rounded-[var(--radius-control)] font-medium transition-all motion-reduce:transition-none focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

  const variants = {
    primary: "border border-[var(--color-accent)] bg-[var(--color-accent)] text-white hover:opacity-90 font-semibold",
    secondary: "bg-transparent border border-[var(--color-line)] text-[var(--color-text)] hover:bg-[var(--color-surface-2)]",
    danger: "bg-[var(--color-danger)] text-white hover:opacity-90 font-semibold",
    accent: "bg-[var(--color-accent)] text-white hover:opacity-90 font-semibold",
    ghost: "bg-transparent text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]"
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-6 py-3 text-base"
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${
        result === "error" ? "border border-[var(--color-danger)]" : ""
      } ${className}`}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      <span className="relative inline-grid min-w-0">
        <span className="invisible whitespace-nowrap" aria-hidden="true">{children}</span>
        {(pending || result === "success" || result === "error") && (
          <span className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap" aria-live="polite">
            {pending ? <><Spinner label={pendingText} />{pendingText}</>
              : result === "success" ? successText : errorText}
          </span>
        )}
        {!(pending || result === "success" || result === "error") && (
          <span className="absolute inset-0 flex items-center justify-center whitespace-nowrap">{children}</span>
        )}
      </span>
    </button>
  );
}