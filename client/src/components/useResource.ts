import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../services/api';

/** GET-запрос с состояниями загрузки и ошибки; устаревшие ответы игнорируются. */
export const useResource = <T>(path: string) => {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>({ path: '' });

  useEffect(() => {
    let cancelled = false;
    api<T>(path)
      .then((data) => !cancelled && setResult({ path, data }))
      .catch((e: unknown) => !cancelled && setResult({ path, error: errorMessage(e) }));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result.path === path;
  return {
    data: current ? result.data : undefined,
    error: current ? result.error : undefined,
    loading: !current,
    reload,
  };
};
