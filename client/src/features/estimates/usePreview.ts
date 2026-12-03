import { useEffect, useState } from 'react';
import { api, errorMessage } from '../../services/api';
import type { Calculation } from './model';

export interface EstimateRequest {
  roomId: string;
  productId: string;
  roomVersion: number;
  wastePercent?: number;
}

/** Предварительный расчёт всегда выполняет сервер; интерфейс формулы не дублирует. */
export const usePreview = (projectId: string, request: EstimateRequest | null) => {
  const key = request ? JSON.stringify(request) : '';
  const [result, setResult] = useState<{ key: string; data?: Calculation; error?: string }>({
    key: '',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api<{ preview: Calculation }>(`/projects/${projectId}/estimates/preview`, {
        method: 'POST',
        body: JSON.parse(key) as EstimateRequest,
      })
        .then((r) => !cancelled && setResult({ key, data: r.preview }))
        .catch((e: unknown) => !cancelled && setResult({ key, error: errorMessage(e) }));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [projectId, key, attempt]);

  const current = key !== '' && result.key === key;
  return {
    data: current ? result.data : undefined,
    error: current ? result.error : undefined,
    loading: key !== '' && !current,
    reload: () => {
      setResult({ key: '' });
      setAttempt((n) => n + 1);
    },
  };
};
