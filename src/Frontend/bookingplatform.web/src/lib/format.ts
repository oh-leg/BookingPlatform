import type { BookingStatus, ResourceDto, ResourceOfferDto } from '../api';

/**
 * Форматирование значений для интерфейса.
 *
 * Даты и время показываются в часовом поясе браузера, а сервис оперирует
 * UTC-моментами и расписанием в Europe/Moscow — поэтому рядом с сеткой слотов
 * всегда выводится название активного пояса (browserTimeZone).
 */

/** .NET DayOfWeek: 0 — воскресенье … 6 — суббота. */
export const WEEKDAY_LABELS: Record<number, string> = {
  0: 'Вс',
  1: 'Пн',
  2: 'Вт',
  3: 'Ср',
  4: 'Чт',
  5: 'Пт',
  6: 'Сб'
};

/** Порядок отображения недели: с понедельника. */
export const WEEKDAY_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  Pending: 'Ожидает',
  Confirmed: 'Подтверждена',
  Rejected: 'Отклонена',
  Cancelled: 'Отменена',
  Completed: 'Завершена'
};

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export function bookingStatusTone(status: BookingStatus): Tone {
  switch (status) {
    case 'Confirmed':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Rejected':
    case 'Cancelled':
      return 'danger';
    case 'Completed':
      return 'neutral';
    default:
      return 'neutral';
  }
}

/** Денежная сумма в валюте услуги; неизвестную валюту показываем без символа. */
export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

/** Длительность услуги: 45 мин, 1 ч, 1 ч 30 мин. */
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '—';

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (hours === 0) return `${rest} мин`;
  if (rest === 0) return `${hours} ч`;
  return `${hours} ч ${rest} мин`;
}

/** Время интервала расписания "09:00:00" → "09:00". */
export function formatTimeOnly(value: string): string {
  return value.slice(0, 5);
}

/** Момент времени в ISO → "чч:мм" в локальной зоне. */
export function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

/** Момент времени в ISO → "дд.мм.гггг". */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Момент времени в ISO → "дд.мм.гггг, чч:мм" в локальной зоне. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
}

/** Дата "YYYY-MM-DD" → "12 августа 2026, вт". */
export function formatDateLong(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00`);

  if (Number.isNaN(date.getTime())) return isoDate;

  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'short'
  });
}

/** Дата "YYYY-MM-DD" → "12.08.2026". */
export function formatDateOnly(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return year && month && day ? `${day}.${month}.${year}` : isoDate;
}

/** Часовой пояс, в котором заданы недельные расписания услуг (BookingOptions.TimeZoneId). */
export const SCHEDULE_TIMEZONE = 'Europe/Moscow';

/** Часовой пояс, в котором браузер показывает время. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Сегодняшняя дата в локальной зоне в формате YYYY-MM-DD (для input[type=date]). */
export function todayIso(): string {
  return toDateOnly(new Date());
}

/** Сдвиг даты "YYYY-MM-DD" на days дней. */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toDateOnly(date);
}

/** Date → "YYYY-MM-DD" в локальной зоне (без UTC-сдвига). */
export function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Начало локальных суток для даты "YYYY-MM-DD" — ISO-момент для фильтров API. */
export function startOfLocalDay(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00`).toISOString();
}

/** Конец локальных суток для даты "YYYY-MM-DD" — ISO-момент для фильтров API. */
export function endOfLocalDay(isoDate: string): string {
  return new Date(`${isoDate}T23:59:59`).toISOString();
}

/** Действующие услуги ресурса. */
export function activeOffers(resource: ResourceDto): ResourceOfferDto[] {
  return resource.offers.filter((offer) => offer.isActive);
}

/** Минимальная цена среди действующих услуг; null, если услуг нет. */
export function minOfferPrice(resource: ResourceDto): ResourceOfferDto | null {
  const offers = activeOffers(resource);
  if (offers.length === 0) return null;

  return offers.reduce((min, offer) => (offer.price < min.price ? offer : min), offers[0]);
}

/** Подпись слотов: "чч:мм" в локальной зоне. */
export function formatSlotTime(iso: string): string {
  return formatTime(iso);
}
