import { useEffect, useState } from 'react';
import { api, errorMessage } from '../../services/api';
import { useDebounced } from '../../components/useDebounced';
import type { QuoteDocument } from './model';

export interface QuoteRequest {
  estimateId: string;
  terms: string;
  discountPercent: number;
  extras: { label: string; amountMinor: number }[];
  revisionOfId?: string;
}

interface Preview {
  document: QuoteDocument;
  /** Незаполненные реквизиты, без которых выпуск невозможен. */
  missing: string[];
}

/** Предпросмотр считает сервер. Пока приходит новый ответ, показывается прежний. */
export const useQuotePreview = (projectId: string, request: QuoteRequest | null) => {
  const key = useDebounced(request ? JSON.stringify(request) : '', 400);
  const [data, setData] = useState<{ key: string; preview?: Preview; error?: string }>({
    key: '',
  });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    api<Preview>(`/projects/${projectId}/quotes/preview`, {
      method: 'POST',
      body: JSON.parse(key) as QuoteRequest,
    })
      .then((preview) => !cancelled && setData({ key, preview }))
      .catch((e: unknown) => !cancelled && setData({ key, error: errorMessage(e) }));
    return () => {
      cancelled = true;
    };
  }, [projectId, key]);

  const current = request !== null && data.key === JSON.stringify(request);
  return {
    preview: data.preview,
    error: current ? data.error : undefined,
    /** true — показанные цифры соответствуют тому, что сейчас в форме. */
    current: current && !data.error,
  };
};
