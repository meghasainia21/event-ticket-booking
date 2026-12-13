import { AlertTriangle } from 'lucide-react';

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-danger bg-danger-tint px-4 py-3 text-sm text-danger"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      <p className="flex-1 font-medium">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="font-bold underline">
          Try again
        </button>
      )}
    </div>
  );
}
