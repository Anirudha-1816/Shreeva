import React from "react";
export function ProgressBar({ value = 0, max = 100, color = "var(--color-accent)", className = "", height = "h-2" }) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);
  return (
    <div className={`w-full bg-[var(--color-surface-2)] rounded-full overflow-hidden ${height} ${className}`}>
      <div
        className="h-full transition-all duration-500 rounded-full"
        style={{ width: `${percentage}%`, backgroundColor: color }}
      />
    </div>
  );
}