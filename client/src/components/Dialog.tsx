import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '../i18n';

/** Модальное окно на нативном <dialog>: фокус остаётся внутри, Esc закрывает. */
export const Dialog = (props: { label: string; onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={props.label}
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <button
        type="button"
        className="dialog-close"
        aria-label={t('Закрыть')}
        onClick={props.onClose}
      >
        <X size={18} />
      </button>
      {props.children}
    </dialog>
  );
};

export const ConfirmDialog = (props: {
  title: string;
  text: string;
  confirm: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) => (
  <Dialog label={props.title} onClose={props.onClose}>
    <h2>{props.title}</h2>
    <p>{props.text}</p>
    <div className="dialog-actions">
      <button type="button" onClick={props.onClose}>
        {t('Отмена')}
      </button>
      <button type="button" className="danger" disabled={props.busy} onClick={props.onConfirm}>
        {props.confirm}
      </button>
    </div>
  </Dialog>
);
