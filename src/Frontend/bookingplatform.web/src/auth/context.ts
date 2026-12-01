import { createContext, useContext } from 'react';
import type { User } from 'oidc-client-ts';
import { displayNameOf } from './oidc';
import { isAdminToken } from './roles';

/*
 * Контекст сессии и его типы.
 *
 * Вынесен отдельно от AuthProvider, чтобы модуль провайдера экспортировал
 * только компонент: иначе правило react-refresh/only-export-components
 * ломает fast refresh при правке провайдера.
 */

/** Состояние сессии: страницы приложения живут в любом из этих состояний. */
export type AuthStatus = 'checking' | 'anonymous' | 'authenticated';

export interface AuthState {
  status: AuthStatus;
  /** Имя для шапки (только в статусе authenticated). */
  userName: string | null;
  /** Access token для вызовов API (только в статусе authenticated). */
  accessToken: string | null;
  /** Есть ли роль booking-admin: от неё зависит доступ к админскому экрану. */
  isAdmin: boolean;
  /** Текст ошибки входа/сессии — показывается пользователю. */
  error: string | null;
}

export interface AuthContextValue extends AuthState {
  /** Запускает вход; returnTo — куда вернуться после Keycloak (по умолчанию текущая страница). */
  login: (returnTo?: string) => Promise<void>;
  /** Завершает сессию в Keycloak и возвращает на главную. */
  logout: () => Promise<void>;
  /** Сбрасывает сессию без похода в Keycloak, например когда API ответил 401. */
  endSession: (message: string) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/** Доступ к сессии. Использовать можно только внутри AuthProvider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (context === null) {
    throw new Error('useAuth вызван вне AuthProvider');
  }

  return context;
}

export const CHECKING_STATE: AuthState = {
  status: 'checking',
  userName: null,
  accessToken: null,
  isAdmin: false,
  error: null
};

export const ANONYMOUS_STATE: AuthState = {
  status: 'anonymous',
  userName: null,
  accessToken: null,
  isAdmin: false,
  error: null
};

/** Состояние авторизованной сессии по данным oidc-client-ts. */
export function stateForUser(user: User | null): AuthState {
  if (user === null) {
    return ANONYMOUS_STATE;
  }

  return {
    status: 'authenticated',
    userName: displayNameOf(user),
    accessToken: user.access_token,
    isAdmin: isAdminToken(user.access_token),
    error: null
  };
}
