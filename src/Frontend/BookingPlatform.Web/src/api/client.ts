import { ApiError } from './errors';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  /** Тело запроса: сериализуется в JSON, заголовок Content-Type ставится автоматически. */
  body?: unknown;
  /**
   * Access token Keycloak. Без него запрос уходит анонимно — так работает
   * публичное чтение каталога; остальные эндпоинты шлюз отклонит с 401.
   */
  token?: string | null;
  signal?: AbortSignal;
}

const NETWORK_ERROR_MESSAGE =
  'Сервис недоступен. Проверьте, что шлюз и микросервисы запущены.';

interface ProblemDetailsBody {
  status?: number;
  title?: string;
  detail?: string;
}

/** Заголовки запроса: JSON ожидаем и отдаём, токен — только при наличии сессии. */
function buildHeaders(body: unknown, token: string | null | undefined): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (typeof token === 'string' && token.length > 0) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

/** Превращает неуспешный ответ в ApiError, разбирая ProblemDetails от сервисов. */
async function toApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetailsBody | null = null;

  try {
    problem = (await response.json()) as ProblemDetailsBody;
  } catch {
    // Тело не JSON (например, 502 от ingress) — останется только статус.
  }

  const detail = problem?.detail ?? problem?.title ?? null;

  if (response.status === 401) {
    return new ApiError(401, detail ?? 'Сессия истекла — войдите заново.');
  }

  if (response.status === 403) {
    return new ApiError(403, detail ?? 'Недостаточно прав для этого действия.');
  }

  return new ApiError(response.status, detail ?? `Запрос завершился с ошибкой ${response.status}.`);
}

/**
 * Единственная точка выхода в API через YARP-шлюз.
 *
 * Возвращает разобранный JSON, либо undefined для 204 и пустого тела.
 */
export async function apiRequest<T = void>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, token, signal } = options;

  let response: Response;

  try {
    response = await fetch(path, {
      method,
      headers: buildHeaders(body, token),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal
    });
  } catch (error) {
    // Отмену запроса пробрасываем как есть: вызывающий её сам инициировал.
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    throw new ApiError(0, NETWORK_ERROR_MESSAGE);
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  const text = await response.text();

  if (text.trim().length === 0) {
    return undefined as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(response.status, 'Сервис вернул ответ в неизвестном формате.');
  }
}

/** Собирает query-строку, пропуская пустые значения. */
export function queryString(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue;
    search.set(key, String(value));
  }

  const result = search.toString();
  return result.length === 0 ? '' : `?${result}`;
}
