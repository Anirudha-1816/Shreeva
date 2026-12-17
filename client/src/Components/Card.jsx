import React from "react";
export function Card({ children, className = "", ...props }) {
  return (
    <div
      className={`bg-[var(--color-surface)] border border-[var(--color-line)] rounded-xl p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}