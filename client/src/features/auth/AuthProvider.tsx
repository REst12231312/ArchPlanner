import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  api,
  ApiError,
  errorMessage,
  setCsrfToken,
  setUnauthorizedHandler,
} from '../../services/api';
import { AuthContext, type Auth, type AuthState, type Profile } from './context';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const accept = useCallback((profile: Profile) => {
    setCsrfToken(profile.csrfToken);
    setState({ status: 'authenticated', profile });
  }, []);

  const drop = useCallback(() => {
    setCsrfToken('');
    setState({ status: 'anonymous' });
  }, []);

  useEffect(() => setUnauthorizedHandler(drop), [drop]);

  useEffect(() => {
    let cancelled = false;
    api<Profile>('/me')
      .then((profile) => !cancelled && accept(profile))
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) drop();
        else setState({ status: 'error', message: errorMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, accept, drop]);

  const auth = useMemo<Auth>(
    () => ({
      state,
      reload: () => {
        setState({ status: 'loading' });
        setAttempt((n) => n + 1);
      },
      signIn: async (path, body) => accept(await api<Profile>(path, { method: 'POST', body })),
      signOut: async () => {
        await api('/auth/logout', { method: 'POST' });
        drop();
      },
    }),
    [state, accept, drop],
  );

  return <AuthContext value={auth}>{children}</AuthContext>;
};
