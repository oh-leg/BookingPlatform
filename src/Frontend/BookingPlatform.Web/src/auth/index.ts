/**
 * Авторизация через Keycloak (OIDC + PKCE). Публичный API модуля.
 *
 * Состояние сессии живёт в AuthProvider, доступ к нему — через useAuth.
 */
export { AuthProvider } from './AuthProvider';
export { useAuth } from './context';
export type { AuthContextValue, AuthState, AuthStatus } from './context';

/** Прежнее имя типа результата useAuth — оставлено для существующих импортов. */
export type { AuthContextValue as UseAuthResult } from './context';

export { RequireAuth } from './RequireAuth';
