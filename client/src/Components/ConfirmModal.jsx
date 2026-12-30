import { Button } from './Button';
import { useDialogFocus } from './useDialogFocus';

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  loadingText = 'Processing...',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
  error,
  confirmVariant = 'danger',
}) {
  const dialogRef = useDialogFocus(isOpen, onCancel);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 pb-[env(safe-area-inset-bottom)] sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
        tabIndex={-1}
        className="max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-md overflow-y-auto rounded-t-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-xl sm:p-6"
      >
        <h2 id="confirm-modal-title" className="text-lg font-semibold text-[var(--color-text)]">{title}</h2>
        <p id="confirm-modal-message" className="mt-2 text-sm text-[var(--color-muted)]">{message}</p>
        {error && <p role="alert" className="mt-3 text-sm text-[var(--color-danger)]">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onCancel}>
            {cancelText}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            pending={loading}
            pendingText={loadingText}
            disabled={loading}
            onClick={onConfirm}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
