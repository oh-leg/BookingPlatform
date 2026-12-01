/**
 * DTO уведомления — зеркало BookingPlatform.Shared.Notifications.NotificationMessage.
 * Имена полей в camelCase заданы на сервере (AddJsonProtocol → JsonNamingPolicy.CamelCase).
 */
export interface NotificationMessage {
  id: string;
  /** Тип события: test, booking.status-changed и т.п. */
  kind: string;
  title: string;
  text: string;
  /** Бронь, к которой относится событие (null для служебных уведомлений). */
  bookingId: string | null;
  /** Момент формирования уведомления в ISO-8601 (UTC). */
  createdAt: string;
}
