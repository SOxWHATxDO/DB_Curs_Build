import { useToast } from '../../hooks/useToast';
import { CloseIcon } from './Icons';

export function ToastStack() {
  const { toasts, dismiss } = useToast();

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
          <span>{toast.message}</span>
          <button type="button" className="toast__close" onClick={() => dismiss(toast.id)} aria-label="Закрыть уведомление">
            <CloseIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
