import React from "react";
import { Button } from "./Button";

export function EmptyState({ title, description, actionText, onAction, icon: Icon }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      {Icon && (
        <div className="p-4 rounded-full bg-[var(--color-surface)] border border-[var(--color-line)] text-[var(--color-muted)] mb-4">
          <Icon className="w-8 h-8" />
        </div>
      )}
      <h3 className="text-lg font-semibold text-white mb-1">{title}</h3>
      <p className="text-sm text-[var(--color-muted)] max-w-sm mb-6">{description}</p>
      {actionText && onAction && (
        <Button onClick={onAction} variant="primary" size="sm">
          {actionText}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({ message = "Something went wrong.", onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="p-4 rounded-full bg-[var(--color-surface)] border border-[var(--color-line)] text-[var(--color-danger)] mb-4">
        ⚠️
      </div>
      <h3 className="text-lg font-semibold text-white mb-1">Error</h3>
      <p className="text-sm text-[var(--color-muted)] max-w-sm mb-6">{message}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary" size="sm">
          Try Again
        </Button>
      )}
    </div>
  );
}