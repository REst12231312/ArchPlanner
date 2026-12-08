import { useCallback, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type Notify } from './toast';

interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'error';
}

/** Короткие уведомления о результате действия. Область объявляется программам чтения с экрана. */
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);

  const notify = useCallback<Notify>((message, kind = 'success') => {
    const id = ++next.current;
    setToasts((all) => [...all, { id, message, kind }].slice(-3));
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 5000);
  }, []);

  return (
    <ToastContext value={notify}>
      {children}
      <div className="toasts" role="status">
        {toasts.map((toast) => (
          <p key={toast.id} className={`toast ${toast.kind}`}>
            {toast.message}
          </p>
        ))}
      </div>
    </ToastContext>
  );
};
