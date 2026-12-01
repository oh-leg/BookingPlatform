/*
 * DTO сервисов в том виде, в котором они реально приходят по HTTP.
 *
 * Особенности контракта, на которые опирается фронтенд:
 *  - ResourceService не настраивает JsonStringEnumConverter, поэтому его enum'ы
 *    (например, type у исключения расписания) приходят числами;
 *  - BookingService, наоборот, сериализует BookingStatus строкой;
 *  - DateTimeOffset — строка ISO-8601 со смещением (слоты всегда в UTC);
 *  - TimeOnly — строка "HH:mm:ss";
 *  - decimal — число.
 */

/* ---------- ResourceService ---------- */

export interface ResourceTypeDto {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ResourceScheduleDto {
  id: string;
  /** .NET DayOfWeek: 0 — воскресенье, 1 — понедельник, … 6 — суббота. */
  dayOfWeek: number;
  /** Локальное время начала интервала в часовом поясе расписания ("09:00:00"). */
  startTime: string;
  /** Локальное время конца интервала ("13:00:00"). */
  endTime: string;
  isActive: boolean;
}

export interface ResourceOfferDto {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  cancellationDeadlineHours: number;
  requiresConfirmation: boolean;
  isActive: boolean;
  createdAt: string;
  schedule: ResourceScheduleDto[];
}

/** Исключение расписания: 1 — недоступен, 2 — доступен. */
export type ScheduleOverrideType = 1 | 2;

export interface ScheduleOverrideDto {
  id: string;
  startAt: string;
  endAt: string;
  type: ScheduleOverrideType;
  reason: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ResourceDto {
  id: string;
  resourceType: ResourceTypeDto;
  name: string;
  description: string | null;
  location: string | null;
  capacity: number | null;
  metadata: Record<string, string> | null;
  isActive: boolean;
  createdAt: string;
  offers: ResourceOfferDto[];
  scheduleOverrides: ScheduleOverrideDto[];
}

export interface CreateResourceInput {
  resourceTypeName: string;
  resourceTypeDescription?: string | null;
  name: string;
  description?: string | null;
  location?: string | null;
  capacity?: number | null;
  metadata?: Record<string, string> | null;
}

export interface CreateOfferInput {
  name: string;
  description?: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  cancellationDeadlineHours: number;
  requiresConfirmation: boolean;
}

export interface CreateScheduleInput {
  /** .NET DayOfWeek: 1 — понедельник … 6 — суббота, 0 — воскресенье. */
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

/* ---------- BookingService ---------- */

export type BookingStatus = 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Completed';

export interface SlotDto {
  startAt: string;
  endAt: string;
}

export interface BookingDto {
  id: string;
  userId: string;
  resourceId: string;
  offerId: string;
  offerName: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  price: number;
  currency: string;
  requiresConfirmation: boolean;
  cancellationDeadline: string;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
}

export interface BookingHistoryItemDto {
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  changedBy: string;
  changedAt: string;
  reason: string | null;
}

export interface CreateBookingInput {
  resourceId: string;
  offerId: string;
  /** Начало слота ровно таким, каким его вернул GET /api/bookings/slots. */
  startAt: string;
  comment?: string | null;
}
