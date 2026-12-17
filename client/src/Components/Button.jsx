import React from "react";
export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  ...props
}) {
  const baseStyles = "inline-flex items-center justify-center font-medium transition-all focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer rounded-lg";

  const variants = {
    primary: "bg-white text-black hover:bg-neutral-200 font-semibold shadow-sm",
    secondary: "bg-transparent border border-[var(--color-line)] text-white hover:bg-[var(--color-surface-2)]",
    danger: "bg-[var(--color-danger)] text-black hover:opacity-90 font-semibold",
    accent: "bg-[var(--color-accent)] text-black hover:opacity-90 font-semibold",
    ghost: "bg-transparent text-[var(--color-muted)] hover:text-white hover:bg-[var(--color-surface-2)]"
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-6 py-3 text-base"
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}