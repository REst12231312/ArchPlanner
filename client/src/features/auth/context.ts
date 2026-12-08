import { t } from '../../i18n';
import { createContext, useContext } from 'react';
import type { Role } from '../../shared/roles';

export interface Profile {
  user: { id: string; email: string; fullName: string };
  company: { id: string; name: string; currency: string };
  role: Role;
  csrfToken: string;
  /** Пароль задан другим человеком: сначала его нужно сменить. */
  mustChangePassword: boolean;
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'anonymous' }
  | { status: 'authenticated'; profile: Profile };

export interface Auth {
  state: AuthState;
  reload: () => void;
  signIn: (path: '/auth/login' | '/auth/register', body: unknown) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<Auth | null>(null);

export const useAuth = () => {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error(t('useAuth вне AuthProvider'));
  return auth;
};

export const useProfile = () => {
  const { state } = useAuth();
  if (state.status !== 'authenticated') throw new Error(t('Нет активной сессии'));
  return state.profile;
};
