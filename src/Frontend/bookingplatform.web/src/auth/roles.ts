/**
 * Роли пользователя из access token Keycloak.
 *
 * Роли лежат в payload'е токена (realm_access.roles) — читаем их без запросов
 * к сервисам: от этого зависит только видимость интерфейса. Настоящую проверку
 * выполняет сервер, поэтому UI-скрытие не является защитой.
 */
const ADMIN_ROLE = 'booking-admin';

interface JwtPayload {
  realm_access?: { roles?: unknown };
}

/** Декодирует payload JWT (base64url → JSON). Некорректный токен даёт пустой объект. */
function decodePayload(token: string): JwtPayload {
  const [, payload] = token.split('.');

  if (!payload) return {};

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );

    return JSON.parse(json) as JwtPayload;
  } catch {
    return {};
  }
}

/** Все роли realm из токена. */
export function rolesFromAccessToken(token: string): string[] {
  const roles = decodePayload(token).realm_access?.roles;

  return Array.isArray(roles) ? roles.filter((role): role is string => typeof role === 'string') : [];
}

/** Есть ли у токена роль администратора бронирований. */
export function isAdminToken(token: string | null): boolean {
  return token !== null && rolesFromAccessToken(token).includes(ADMIN_ROLE);
}
