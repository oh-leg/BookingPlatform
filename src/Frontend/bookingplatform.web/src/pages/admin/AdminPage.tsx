import { useState } from 'react';
import {
  ApiError,
  confirmBooking,
  listResourceBookings,
  listResources,
  rejectBooking,
  toErrorMessage
} from '../../api';
import type { BookingDto, BookingStatus } from '../../api';
import { useAuth } from '../../auth';
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Icon,
  Modal,
  Select,
  Spinner,
  StatusBadge,
  Table,
  Textarea,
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
import styles from './AdminPage.module.css';

const STATUS_OPTIONS: Array<{ value: BookingStatus | ''; label: string }> = [
  { value: 'Pending', label: 'Ожидают подтверждения' },
  { value: '', label: 'Все статусы' },
  { value: 'Confirmed', label: 'Подтверждённые' },
  { value: 'Completed', label: 'Завершённые' },
  { value: 'Cancelled', label: 'Отменённые' },
  { value: 'Rejected', label: 'Отклонённые' }
];

/**
 * Админский экран: брони одного ресурса за период.
 *
 * Отдельного «инбокса всех заявок» API не даёт — администратор выбирает ресурс
 * и период, а по умолчанию видит только ожидающие подтверждения.
 */
export function AdminPage() {
  const { accessToken } = useAuth();
  const token = accessToken ?? '';

  const resourcesState = useAsyncData('resources', (signal) => listResources(signal));
  const resources = resourcesState.data ?? [];

  const [selectedResourceId, setSelectedResourceId] = useState('');
  const [fromDay, setFromDay] = useState(todayIso());
  const [toDay, setToDay] = useState(addDays(todayIso(), 30));
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('Pending');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Действующий ресурс: явный выбор, иначе первый из списка — без эффекта синхронизации.
  const resourceId = resources.some((item) => item.id === selectedResourceId)
    ? selectedResourceId
    : (resources[0]?.id ?? '');

  const bookingsState = useAsyncData(
    `admin-bookings:${resourceId}:${fromDay}:${toDay}`,
    (signal) =>
      listResourceBookings(
        resourceId,
        { from: startOfLocalDay(fromDay), to: endOfLocalDay(toDay) },
        token,
        signal
      ),
    { enabled: token !== '' && resourceId !== '' }
  );

  const bookings = bookingsState.data ?? [];
  const filtered =
    statusFilter === '' ? bookings : bookings.filter((booking) => booking.status === statusFilter);

  const runAction = async (booking: BookingDto, action: () => Promise<BookingDto>): Promise<void> => {
    setBusyId(booking.id);
    setActionError(null);

    try {
      await action();
      bookingsState.reload();
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setActionError(
          'Действие доступно только роли booking-admin. Если вы администратор — проверьте, что токен получен после выдачи роли.'
        );
      } else {
        setActionError(toErrorMessage(error));
      }
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async (): Promise<void> => {
    if (rejectTarget === null) return;

    await runAction(rejectTarget, () =>
      rejectBooking(rejectTarget.id, token, rejectReason.trim() === '' ? null : rejectReason.trim())
    );

    setRejectTarget(null);
    setRejectReason('');
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>Администрирование броней</h1>
          <p className={styles.lead}>
            Выберите ресурс и период. Подтверждение и отклонение доступны только роли
            booking-admin.
          </p>
        </div>
      </header>

      <div className={styles.filters}>
        <Field label="Ресурс" htmlFor="admin-resource">
          <Select
            id="admin-resource"
            value={resourceId}
            onChange={(event) => setSelectedResourceId(event.target.value)}
          >
            {resources.length === 0 && <option value="">Ресурсов нет</option>}
            {resources.map((resource) => (
              <option key={resource.id} value={resource.id}>
                {resource.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="С" htmlFor="admin-from">
          <TextInput
            id="admin-from"
            type="date"
            value={fromDay}
            onChange={(event) => setFromDay(event.target.value === '' ? fromDay : event.target.value)}
          />
        </Field>

        <Field label="По" htmlFor="admin-to">
          <TextInput
            id="admin-to"
            type="date"
            value={toDay}
            onChange={(event) => setToDay(event.target.value === '' ? toDay : event.target.value)}
          />
        </Field>

        <Field label="Статус" htmlFor="admin-status">
          <Select
            id="admin-status"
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

        <div className={styles.refresh}>
          <Button
            variant="secondary"
            onClick={bookingsState.reload}
            disabled={bookingsState.status === 'loading' || resourceId === ''}
          >
            <Icon name="refresh" size={14} /> Обновить
          </Button>
        </div>
      </div>

      {actionError !== null && <Alert tone="error">{actionError}</Alert>}

      {resourcesState.status === 'error' && (
        <Alert tone="error" title="Не удалось загрузить ресурсы">
          {resourcesState.error}
        </Alert>
      )}

      {bookingsState.status === 'loading' && bookings.length === 0 && (
        <Spinner label="Загружаем брони ресурса…" />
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

      {bookingsState.status === 'success' && filtered.length === 0 && (
        <EmptyState
          icon="checkCircle"
          title="Заявок нет"
          description="За выбранный период и статус броней не найдено."
        />
      )}

      {filtered.length > 0 && (
        <>
          <p className={styles.count}>Записей: {filtered.length}</p>
          <Table>
            <thead>
              <tr>
                <th>Когда</th>
                <th>Услуга</th>
                <th>Клиент</th>
                <th>Стоимость</th>
                <th>Статус</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((booking) => (
                <tr key={booking.id}>
                  <td className={styles.nowrap}>
                    {formatDate(booking.startAt)}
                    <span className={styles.time}>{formatTime(booking.startAt)}</span>
                  </td>
                  <td>{booking.offerName}</td>
                  <td className={styles.userId} title={booking.userId}>
                    {shortId(booking.userId)}
                  </td>
                  <td className={styles.nowrap}>{formatMoney(booking.price, booking.currency)}</td>
                  <td>
                    <StatusBadge status={booking.status} />
                  </td>
                  <td className={styles.actions}>
                    {booking.status === 'Pending' && (
                      <>
                        <Button
                          busy={busyId === booking.id}
                          onClick={() =>
                            void runAction(booking, () => confirmBooking(booking.id, token))
                          }
                        >
                          Подтвердить
                        </Button>
                        <Button
                          variant="danger"
                          disabled={busyId !== null}
                          onClick={() => {
                            setRejectTarget(booking);
                            setRejectReason('');
                          }}
                        >
                          Отклонить
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}

      {rejectTarget !== null && (
        <Modal
          title="Отклонить бронь"
          onClose={() => setRejectTarget(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setRejectTarget(null)}>
                Отмена
              </Button>
              <Button variant="danger" onClick={() => void submitReject()} busy={busyId !== null}>
                Отклонить
              </Button>
            </>
          }
        >
          <p className={styles.muted}>
            {rejectTarget.offerName} · {formatDate(rejectTarget.startAt)},{' '}
            {formatTime(rejectTarget.startAt)}
          </p>
          <Field label="Причина (увидит клиент)" htmlFor="reject-reason">
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              maxLength={300}
              placeholder="Например: ресурс недоступен в это время"
            />
          </Field>
        </Modal>
      )}
    </div>
  );
}

/** sub из Keycloak — UUID; в таблице хватает начала. */
function shortId(value: string): string {
  return value.length > 8 ? `${value.slice(0, 8)}…` : value;
}
