import { AlertTriangle, Check, Info, Undo2, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  detail?: string;
  tone?: 'info' | 'success' | 'warn';
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastBarProps {
  toast: ToastItem | null;
  onDismiss: () => void;
}

export function ToastBar({ toast, onDismiss }: ToastBarProps) {
  if (!toast) return null;

  const tone = toast.tone ?? 'info';
  const Icon =
    tone === 'success' ? Check : tone === 'warn' ? AlertTriangle : Info;
  const iconColor =
    tone === 'success'
      ? 'text-[#47B58D]'
      : tone === 'warn'
        ? 'text-[#D9AE59]'
        : 'text-[#3BA3B5]';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-center justify-between gap-4 rounded-lg border border-white/15 bg-[#10161C]/82 px-4 py-3 text-sm text-[#EEF2F6] shadow-2xl backdrop-blur-xl backdrop-saturate-150"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
        <div className="min-w-0">
          <p className="text-xs font-medium leading-snug text-[#EEF2F6]">
            {toast.message}
          </p>
          {toast.detail && (
            <p className="mt-0.5 truncate text-[11px] text-[#8C9CAE]">
              {toast.detail}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              onDismiss();
            }}
            className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-[#EEF2F6] transition-colors hover:bg-white/20 whitespace-nowrap"
          >
            <Undo2 className="h-3 w-3" />
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-1 text-[#8C9CAE] transition-colors hover:bg-white/10 hover:text-[#EEF2F6]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
