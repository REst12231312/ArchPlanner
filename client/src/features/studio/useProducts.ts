import { useEffect, useState } from 'react';
import { api, errorMessage } from '../../services/api';
import type { Product } from '../catalog/model';

/** Товары по идентификаторам: догружает недостающие (из вариантов, черновика, чужой версии). */
export const useProducts = (
  ids: string[],
  initial: Product | null,
  onError: (message: string) => void,
) => {
  const [known, setKnown] = useState<Record<string, Product>>(() =>
    initial ? { [initial.id]: initial } : {},
  );
  const missing = [...new Set(ids)].filter((id) => !known[id]).join();

  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    Promise.all(missing.split(',').map((id) => api<{ product: Product }>(`/products/${id}`)))
      .then((results) => {
        if (cancelled) return;
        setKnown((current) => ({
          ...current,
          ...Object.fromEntries(results.map((r) => [r.product.id, r.product])),
        }));
      })
      .catch((e: unknown) => !cancelled && onError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [missing, onError]);

  return known;
};
