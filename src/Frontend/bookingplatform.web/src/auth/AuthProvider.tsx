import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User } from 'oidc-client-ts';
import { toErrorMessage } from '../api';
import {
  ANONYMOUS_STATE,
  AuthContext,
  CHECKING_STATE,
  stateForUser,
  type AuthContextValue,
  type AuthState
} from './context';
import {
  authErrorFromUrl,
  clearAuthParamsFromUrl,
  completeSigninRedirect,
  consumeReturnTo,
  getValidUser,
  isSigninRedirectCallback,
  rememberReturnTo,
  signOut,
  startSignin,
  userManager
} from './oidc';

/**
 * Сессия Keycloak для всего приложения.
 *
 * Инициализация выполняется ровно один раз: code из Keycloak одноразовый,
 * поэтому повторный прогон под React.StrictMode отсекается ссылкой-флагом.
 * Возврат на исходную страницу делается после обмена кода, через navigate:
 * redirectUri у зарегистрированного клиента — корень приложения.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(CHECKING_STATE);
  const initialized = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    void (async () => {
      const callbackError = authErrorFromUrl();

      if (callbackError !== null) {
        clearAuthParamsFromUrl();
        setState({ ...ANONYMOUS_STATE, error: callbackError });
        return;
      }

      try {
        if (isSigninRedirectCallback()) {
          await completeSigninRedirect();
        }

        const user = await getValidUser();
        setState(stateForUser(user));

        if (user !== null) {
          const returnTo = consumeReturnTo();

          if (returnTo !== null && returnTo !== window.location.pathname + window.location.search) {
            navigate(returnTo, { replace: true });
          }
        }
      } catch (error) {
        clearAuthParamsFromUrl();
        setState({ ...ANONYMOUS_STATE, error: toErrorMessage(error) });
      }
    })();
  }, [navigate]);

  // Продление токена. Access token живёт 5 минут, поэтому состояние сессии должно
  // следовать за событиями oidc-client-ts: иначе интерфейс продолжит показывать
  // пользователя вошедшим, а API будет отвечать 401 на каждый запрос.
  // Ошибку тихого продления (например, iframe заблокирован браузером) намеренно
  // не превращаем в выход: сессию закрывает только реальное истечение токена.
  useEffect(() => {
    const onUserLoaded = (user: User): void => setState(stateForUser(user));
    const onUserUnloaded = (): void => setState(ANONYMOUS_STATE);
    const onSessionExpired = (): void =>
      setState({ ...ANONYMOUS_STATE, error: 'Сессия истекла — войдите заново.' });

    userManager.events.addUserLoaded(onUserLoaded);
    userManager.events.addUserUnloaded(onUserUnloaded);
    userManager.events.addAccessTokenExpired(onSessionExpired);

    return () => {
      userManager.events.removeUserLoaded(onUserLoaded);
      userManager.events.removeUserUnloaded(onUserUnloaded);
      userManager.events.removeAccessTokenExpired(onSessionExpired);
    };
  }, []);

  const login = useCallback(async (returnTo?: string): Promise<void> => {
    setState((previous) => ({ ...previous, error: null }));
    rememberReturnTo(returnTo ?? window.location.pathname + window.location.search);

    try {
      await startSignin();
    } catch (error) {
      setState({ ...ANONYMOUS_STATE, error: toErrorMessage(error) });
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await signOut();
    } catch (error) {
      setState({ ...ANONYMOUS_STATE, error: toErrorMessage(error) });
    }
  }, []);

  const endSession = useCallback((message: string): void => {
    void userManager.removeUser();
    setState({ ...ANONYMOUS_STATE, error: message });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, logout, endSession }),
    [state, login, logout, endSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
