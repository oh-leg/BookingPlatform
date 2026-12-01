import { apiRequest, queryString } from './client';
import type {
  BookingDto,
  BookingHistoryItemDto,
  BookingStatus,
  CreateBookingInput,
  SlotDto
} from './types';

/*
 * BookingService через шлюз. Здесь нет анонимных операций:
 * все эндпоинты требуют access token Keycloak.
 */

export interface SlotsQuery {
  resourceId: string;
  offerId: string;
  /** Дата в формате YYYY-MM-DD; период не может превышать 31 день. */
  from: string;
  to: string;
}

/** Свободные слоты услуги: время приходит в UTC, показывать нужно в локальной зоне. */
export function listSlots(query: SlotsQuery, token: string, signal?: AbortSignal): Promise<SlotDto[]> {
  return apiRequest<SlotDto[]>(`/api/bookings/slots${queryString({ ...query })}`, { token, signal });
}

export function createBooking(input: CreateBookingInput, token: string): Promise<BookingDto> {
  return apiRequest<BookingDto>('/api/bookings', { method: 'POST', body: input, token });
}

export interface MyBookingsQuery {
  status?: BookingStatus | null;
  /** ISO-момент начала периода фильтра. */
  from?: string | null;
  /** ISO-момент конца периода фильтра. */
  to?: string | null;
}

/** Брони текущего пользователя (администратор видит здесь только свои). */
export function listMyBookings(
  query: MyBookingsQuery,
  token: string,
  signal?: AbortSignal
): Promise<BookingDto[]> {
  return apiRequest<BookingDto[]>(`/api/bookings${queryString({ ...query })}`, { token, signal });
}

export function getBooking(id: string, token: string, signal?: AbortSignal): Promise<BookingDto> {
  return apiRequest<BookingDto>(`/api/bookings/${encodeURIComponent(id)}`, { token, signal });
}

export function getBookingHistory(
  id: string,
  token: string,
  signal?: AbortSignal
): Promise<BookingHistoryItemDto[]> {
  return apiRequest<BookingHistoryItemDto[]>(
    `/api/bookings/${encodeURIComponent(id)}/history`,
    { token, signal }
  );
}

export function cancelBooking(id: string, token: string, reason?: string | null): Promise<BookingDto> {
  return apiRequest<BookingDto>(`/api/bookings/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: { reason: reason ?? null },
    token
  });
}

/** Только роль booking-admin: у остальных шлюз/сервис вернут 403. */
export function confirmBooking(id: string, token: string): Promise<BookingDto> {
  return apiRequest<BookingDto>(`/api/bookings/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
    token
  });
}

/** Только роль booking-admin. */
export function rejectBooking(id: string, token: string, reason?: string | null): Promise<BookingDto> {
  return apiRequest<BookingDto>(`/api/bookings/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { reason: reason ?? null },
    token
  });
}

export interface ResourceBookingsQuery {
  /** ISO-момент, обязателен. */
  from: string;
  /** ISO-момент, обязателен и должен быть больше from. */
  to: string;
}

/** Все брони ресурса за период — доступно только администратору. */
export function listResourceBookings(
  resourceId: string,
  query: ResourceBookingsQuery,
  token: string,
  signal?: AbortSignal
): Promise<BookingDto[]> {
  return apiRequest<BookingDto[]>(
    `/api/bookings/resources/${encodeURIComponent(resourceId)}${queryString({ ...query })}`,
    { token, signal }
  );
}
