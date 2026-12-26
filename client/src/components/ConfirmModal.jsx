import { AlertIcon } from './Icons';

export default function ConfirmModal({
  open,
  title,
  message,
  warning,
  confirmLabel = 'Confirm',
  cancelLabel = 'Keep',
  danger = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/55 p-4 backdrop-blur-xs">
      <div className="animate-toast-in w-full max-w-md space-y-4 rounded-2xl border border-navy-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              danger ? 'bg-red-50 text-red-600' : 'bg-navy-100 text-navy-700'
            }`}
          >
            <AlertIcon className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-lg font-bold text-navy-900">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{message}</p>
          </div>
        </div>

        {warning && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium leading-relaxed text-amber-900">
            {warning}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
          <button type="button" onClick={onCancel} className="btn-outline !py-2 text-sm">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${
              danger ? 'bg-red-600 hover:bg-red-700' : 'bg-navy-700 hover:bg-navy-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
