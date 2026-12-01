import { apiRequest } from './client';
import type {
  CreateOfferInput,
  CreateResourceInput,
  CreateScheduleInput,
  ResourceDto
} from './types';

/*
 * ResourceService через шлюз.
 *
 * Чтение (GET) шлюз пропускает анонимно — это витрина каталога.
 * Запись (POST/PUT) требует access token: маршрут resource-write-route
 * закрыт политикой default.
 */

/** Список ресурсов вместе с услугами и исключениями расписания. */
export function listResources(signal?: AbortSignal): Promise<ResourceDto[]> {
  return apiRequest<ResourceDto[]>('/api/resources', { signal });
}

export function getResource(id: string, signal?: AbortSignal): Promise<ResourceDto> {
  return apiRequest<ResourceDto>(`/api/resources/${encodeURIComponent(id)}`, { signal });
}

/** Создаёт ресурс и возвращает его идентификатор. */
export function createResource(input: CreateResourceInput, token: string): Promise<string> {
  return apiRequest<string>('/api/resources', { method: 'POST', body: input, token });
}

export function updateResource(
  id: string,
  input: Omit<CreateResourceInput, 'resourceTypeName' | 'resourceTypeDescription'>,
  token: string
): Promise<void> {
  return apiRequest<void>(`/api/resources/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: input,
    token
  });
}

export function activateResource(id: string, token: string): Promise<void> {
  return apiRequest<void>(`/api/resources/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
    token
  });
}

export function deactivateResource(id: string, token: string): Promise<void> {
  return apiRequest<void>(`/api/resources/${encodeURIComponent(id)}/deactivate`, {
    method: 'POST',
    token
  });
}

/** Добавляет услугу ресурса и возвращает её идентификатор. */
export function addOffer(resourceId: string, input: CreateOfferInput, token: string): Promise<string> {
  return apiRequest<string>(`/api/resources/${encodeURIComponent(resourceId)}/offers`, {
    method: 'POST',
    body: input,
    token
  });
}

/** Добавляет один интервал недельного расписания услуги. */
export function addOfferSchedule(
  resourceId: string,
  offerId: string,
  input: CreateScheduleInput,
  token: string
): Promise<string> {
  return apiRequest<string>(
    `/api/resources/${encodeURIComponent(resourceId)}/offers/${encodeURIComponent(offerId)}/schedule`,
    { method: 'POST', body: input, token }
  );
}
