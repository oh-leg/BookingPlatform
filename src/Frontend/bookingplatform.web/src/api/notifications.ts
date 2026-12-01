import { apiRequest } from './client';

/**
 * Диагностический эндпоинт ResourceService (/test-data за шлюзом — GET /api/resources/test-data).
 * Оставлен для проверки связки шлюз → сервис: структура ответа заранее не фиксирована.
 */
export function fetchTestData(token?: string | null, signal?: AbortSignal): Promise<unknown> {
  return apiRequest('/api/resources/test-data', { token, signal });
}

/**
 * Просит NotificationService отправить тестовое уведомление текущему пользователю.
 * Само уведомление придёт не в ответе, а по SignalR-хабу.
 */
export function sendTestNotification(token: string): Promise<unknown> {
  return apiRequest('/api/notifications/test', { method: 'POST', token });
}
