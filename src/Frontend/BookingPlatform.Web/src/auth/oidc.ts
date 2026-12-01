import { UserManager, type User } from 'oidc-client-ts';
import { oidcSettings } from './config';

/** Единственный экземпляр клиента OIDC на всё приложение. */
export const userManager = new UserManager({
  authority: oidcSettings.authority,
  client_id: oidcSettings.clientId,
  redirect_uri: oidcSettings.redirectUri,
  post_logout_redirect_uri: oidcSettings.postLogoutRedirectUri,
  response_type: 'code',
  scope: oidcSettings.scope,
  loadUserInfo: true,
  // Access token Keycloak живёт 5 минут: без продления любой запрос к API
  // через несколько минут получал бы 401 при «живой» сессии в интерфейсе.
  automaticSilentRenew: true,
  accessTokenExpiringNotificationTimeInSeconds: 60
});

/** Параметры, которые Keycloak добавляет к redirect_uri. */
const CALLBACK_PARAMS = ['code', 'state', 'session_state', 'iss', 'error', 'error_description'] as const;

function callbackParams(): URLSearchParams {
  return new URLSearchParams(window.location.search);
}

/** true, если страница открыта как redirect_uri после логина в Keycloak. */
export function isSigninRedirectCallback(): boolean {
  return callbackParams().has('code');
}

/** Текст ошибки, если Keycloak вернул пользователя с ?error=... (например, вход отменён). */
export function authErrorFromUrl(): string | null {
  const params = callbackParams();
  const error = params.get('error');
  return error === null ? null : (params.get('error_description') ?? error);
}

/** Убирает служебные параметры Keycloak из адресной строки. */
export function clearAuthParamsFromUrl(): void {
  const params = callbackParams();
  const hasCallbackParams = CALLBACK_PARAMS.some((param) => params.has(param));
  if (!hasCallbackParams) return;

  window.history.replaceState({}, document.title, window.location.pathname);
}

/** Завершает PKCE-обмен: code одноразовый, поэтому вызывать нужно ровно один раз. */
export async function completeSigninRedirect(): Promise<void> {
  await userManager.signinRedirectCallback();
  clearAuthParamsFromUrl();
}

/** Текущий пользователь, если его access_token ещё не истёк; иначе null. */
export async function getValidUser(): Promise<User | null> {
  const user = await userManager.getUser();
  return user !== null && !user.expired ? user : null;
}

/** Отображаемое имя: name -> preferred_username -> sub. */
export function displayNameOf(user: User): string | null {
  const profile = user.profile;
  const candidate = profile.name ?? profile.preferred_username ?? profile.sub;
  return typeof candidate === 'string' ? candidate : null;
}

/** Уводит браузер на страницу входа Keycloak. */
export function startSignin(): Promise<void> {
  return userManager.signinRedirect();
}

/**
 * Ключ, в котором запоминается страница, с которой пользователь ушёл на вход.
 * Keycloak возвращает на redirectUri (корень приложения), поэтому нужный адрес
 * восстанавливается уже после обмена кода — см. AuthProvider.
 */
const RETURN_TO_KEY = 'booking.returnTo';

/** Запоминает путь возврата после входа (в пределах текущего таба). */
export function rememberReturnTo(path: string): void {
  try {
    window.sessionStorage.setItem(RETURN_TO_KEY, path);
  } catch {
    // Приватный режим может запрещать storage — тогда просто вернёмся на главную.
  }
}

/** Отдаёт и очищает сохранённый путь возврата. */
export function consumeReturnTo(): string | null {
  try {
    const path = window.sessionStorage.getItem(RETURN_TO_KEY);
    window.sessionStorage.removeItem(RETURN_TO_KEY);
    return path;
  } catch {
    return null;
  }
}

/** Завершает сессию в Keycloak и возвращает пользователя на главную страницу. */
export function signOut(): Promise<void> {
  return userManager.signoutRedirect();
}
