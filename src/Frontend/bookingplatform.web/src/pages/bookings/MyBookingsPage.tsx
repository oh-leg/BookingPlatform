import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listMyBookings, listResources } from '../../api';
import type { BookingDto, BookingStatus } from '../../api';
import { useAuth } from '../../auth';
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Icon,
  Select,
  Spinner,
  StatusBadge,
  Table,
  TextInput
} from '../../components';
import {
  addDays,
  endOfLocalDay,
  formatDate,
  formatMoney,
  formatTime,
  startOfLocalDay,
  todayIso
} from '../../lib/format';
import { useAsyncData } from '../../lib/useAsyncData';
import { BookingDetailsDialog } from './BookingDetailsDialog';
import styles from './MyBookingsPage.module.css';

const STATUS_OPTIONS: Array<{ value: BookingStatus | ''; label: string }> = [
  { value: '', label: 'Все статусы' },
  { value: 'Pending', label: 'Ожидают' },
  { value: 'Confirmed', label: 'Подтверждённые' },
  { value: 'Completed', label: 'Завершённые' },
  { value: 'Cancelled', label: 'Отменённые' },
  { value: 'Rejected', label: 'Отклонённые' }
];

/** Можно ли ещё отменить бронь (окончательно решает сервер по дедлайну). */
function canCancel(booking: BookingDto): boolean {
  return booking.status === 'Pending' || booking.status === 'Confirmed';
}

/**
 * Мои брони: список с фильтрами по статусу и периоду, детали с историей и отмена.
 *
 * Время в списке показывается в поясе браузера, фильтр периода отправляется
 * на сервер как UTC-инстанты границ локальных суток.
 */
export function MyBookingsPage() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const token = accessToken ?? '';

  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [fromDay, setFromDay] = useState(addDays(todayIso(), -30));
  const [toDay, setToDay] = useState(addDays(todayIso(), 90));
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Названия ресурсов: в BookingResponse есть только resourceId.
  const resourcesState = useAsyncData('resources', (signal) => listResources(signal));
  const resourceNames = useMemo(
    () => new Map((resourcesState.data ?? []).map((resource) => [resource.id, resource.name])),
    [resourcesState.data]
  );

  const bookingsState = useAsyncData(
    `bookings:${statusFilter}:${fromDay}:${toDay}`,
    (signal) =>
      listMyBookings(
        {
          status: statusFilter === '' ? null : statusFilter,
          from: startOfLocalDay(fromDay),
          to: endOfLocalDay(toDay)
        },
        token,
        signal
      ),
    { enabled: token !== '' }
  );

  const bookings = bookingsState.data ?? [];

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>Мои брони</h1>
          <p className={styles.lead}>
            История ваших записей. Период по умолчанию — от 30 дней назад до 90 дней вперёд.
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/')}>
          <Icon name="plus" size={14} /> Новая бронь
        </Button>
      </header>

      <div className={styles.filters}>
        <Field label="Статус" htmlFor="booking-status">
          <Select
            id="booking-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as BookingStatus | '')}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="С" htmlFor="booking-from">
          <TextInput
            id="booking-from"
            type="date"
            value={fromDay}
            onChange={(event) => setFromDay(event.target.value === '' ? fromDay : event.target.value)}
          />
        </Field>

        <Field label="По" htmlFor="booking-to">
          <TextInput
            id="booking-to"
            type="date"
            value={toDay}
            onChange={(event) => setToDay(event.target.value === '' ? toDay : event.target.value)}
          />
        </Field>

        <div className={styles.refresh}>
          <Button
            variant="secondary"
            onClick={bookingsState.reload}
            disabled={bookingsState.status === 'loading'}
          >
            <Icon name="refresh" size={14} /> Обновить
          </Button>
        </div>
      </div>

      {bookingsState.status === 'loading' && bookings.length === 0 && (
        <Spinner label="Загружаем брони…" />
      )}

      {bookingsState.status === 'error' && (
        <Alert tone="error" title="Не удалось загрузить брони">
          {bookingsState.error}
          <div className={styles.retry}>
            <Button variant="secondary" onClick={bookingsState.reload}>
              Повторить
            </Button>
          </div>
        </Alert>
      )}

      {bookingsState.status === 'success' && bookings.length === 0 && (
        <EmptyState
          icon="calendar"
          title="Броней нет"
          description="За выбранный период и статус записей не найдено. Выберите ресурс в каталоге, чтобы забронировать время."
          action={<Button onClick={() => navigate('/')}>Перейти в каталог</Button>}
        />
      )}

      {bookings.length > 0 && (
        <>
          <p className={styles.count}>Записей: {bookings.length}</p>
          <Table>
            <thead>
              <tr>
                <th>Когда</th>
                <th>Услуга</th>
                <th>Ресурс</th>
                <th>Стоимость</th>
                <th>Статус</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id}>
                  <td className={styles.nowrap}>
                    {formatDate(booking.startAt)}
                    <span className={styles.time}>{formatTime(booking.startAt)}</span>
                  </td>
                  <td>{booking.offerName}</td>
                  <td className={styles.muted}>
                    {resourceNames.get(booking.resourceId) ?? '—'}
                  </td>
                  <td className={styles.nowrap}>{formatMoney(booking.price, booking.currency)}</td>
                  <td>
                    <StatusBadge status={booking.status} />
                  </td>
                  <td className={styles.actions}>
                    <Button variant="secondary" onClick={() => setSelectedId(booking.id)}>
                      Детали
                    </Button>
                    {canCancel(booking) && (
                      <Button variant="danger" onClick={() => setSelectedId(booking.id)}>
                        Отменить…
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}

      {selectedId !== null && (
        <BookingDetailsDialog
          bookingId={selectedId}
          token={token}
          onClose={() => setSelectedId(null)}
          onChanged={bookingsState.reload}
        />
      )}
    </div>
  );
}
