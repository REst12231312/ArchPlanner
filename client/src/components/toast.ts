import { t } from '../i18n';
import { createContext, useContext } from 'react';

export type Notify = (message: string, kind?: 'success' | 'error') => void;

export const ToastContext = createContext<Notify | null>(null);

export const useToast = () => {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error(t('useToast вне ToastProvider'));
  return notify;
};
