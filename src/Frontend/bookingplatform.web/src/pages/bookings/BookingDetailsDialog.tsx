import { useState } from 'react';
import { ApiError, cancelBooking, getBooking, getBookingHistory, toErrorMessage } from '../../api';
import type { BookingDto } from '../../api';
import {
  Alert,
  Button,
  Field,
  Modal,
  Spinner,
  StatusBadge,
  Textarea
} from '../../components';
import {
  BOOKING_STATUS_LABEL,
  formatDate,
  formatDateTime,
  formatMoney,
  formatTime
} from '../../lib/format';
import { useAsyncData } from '../../lib/useAsyncData';
import styles from './BookingDetailsDialog.module.css';

export interface BookingDetailsDialogProps {
  bookingId: string;
  token: string;
  onClose: () => void;
  /** Бронь изменилась (например, отменена) — список должен обновиться. */
  onChanged: () => void;
}

/**
 * Детали брони: параметры, история статусов и отмена с причиной.
 *
 * Дата отмены проверяется сервисом: если дедлайн прошёл, вернётся 409 —
 * сообщение показывается прямо в диалоге.
 */
export function BookingDetailsDialog({
  bookingId,
  token,
  onClose,
  onChanged
}: BookingDetailsDialogProps) {
  const bookingState = useAsyncData(`booking:${bookingId}`, (signal) =>
    getBooking(bookingId, token, signal)
  );
  const historyState = useAsyncData(`history:${bookingId}`, (signal) =>
    getBookingHistory(bookingId, token, signal)
  );

  const [current, setCurrent] = useState<BookingDto | null>(null);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const booking = current ?? bookingState.data;
  const cancellable = booking !== null && (booking.status === 'Pending' || booking.status === 'Confirmed');

  const submitCancel = async (): Promise<void> => {
    if (booking === null) return;

    setCancelling(true);
    setError(null);

    try {
      const updated = await cancelBooking(
        booking.id,
        token,
        reason.trim() === '' ? null : reason.trim()
      );

      setCurrent(updated);
      historyState.reload();
      onChanged();
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 409) {
        setError(`${requestError.message} Отменить бронь можно только до дедлайна.`);
      } else {
        setError(toErrorMessage(requestError));
      }
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Modal
      title="Детали брони"
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Закрыть
        </Button>
      }
    >
      {bookingState.status === 'loading' && booking === null && <Spinner label="Загружаем бронь…" />}

      {bookingState.status === 'error' && <Alert tone="error">{bookingState.error}</Alert>}

      {booking !== null && (
        <>
          <div className={styles.head}>
            <div>
              <p className={styles.name}>{booking.offerName}</p>
              <p className={styles.time}>
                {formatDate(booking.startAt)}, {formatTime(booking.startAt)}–
                {formatTime(booking.endAt)}
              </p>
            </div>
            <StatusBadge status={booking.status} />
          </div>

          <dl className={styles.summary}>
            <dt>Стоимость</dt>
            <dd>{formatMoney(booking.price, booking.currency)}</dd>
            <dt>Требует подтверждения</dt>
            <dd>{booking.requiresConfirmation ? 'да' : 'нет'}</dd>
            <dt>Отмена возможна до</dt>
            <dd>{formatDateTime(booking.cancellationDeadline)}</dd>
            <dt>Комментарий</dt>
            <dd>{booking.comment ?? '—'}</dd>
            <dt>Номер брони</dt>
            <dd className={styles.uuid}>{booking.id}</dd>
            {booking.cancelledAt !== null && (
              <>
                <dt>Отменена</dt>
                <dd>{formatDateTime(booking.cancelledAt)}</dd>
              </>
            )}
            {booking.cancellationReason !== null && (
              <>
                <dt>Причина отмены</dt>
                <dd>{booking.cancellationReason}</dd>
              </>
            )}
          </dl>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>История</h3>
            {historyState.status === 'loading' && <Spinner label="Загружаем историю…" />}
            {historyState.status === 'error' && <p className={styles.muted}>{historyState.error}</p>}
            {historyState.data !== null &&
              (historyState.data.length === 0 ? (
                <p className={styles.muted}>Записей нет.</p>
              ) : (
                <ul className={styles.history}>
                  {historyState.data.map((item, index) => (
                    <li key={`${item.changedAt}-${index}`} className={styles.historyItem}>
                      <span className={styles.historyStatus}>
                        {item.fromStatus === null
                          ? 'Создание'
                          : BOOKING_STATUS_LABEL[item.fromStatus]}
                        {' → '}
                        {BOOKING_STATUS_LABEL[item.toStatus]}
                      </span>
                      <span className={styles.historyMeta}>
                        {formatDateTime(item.changedAt)}
                        {item.reason !== null && ` · ${item.reason}`}
                      </span>
                    </li>
                  ))}
                </ul>
              ))}
          </section>

          {cancellable && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Отмена</h3>
              {error !== null && <Alert tone="error">{error}</Alert>}
              <Field label="Причина (необязательно)" htmlFor="cancel-reason">
                <Textarea
                  id="cancel-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={300}
                  placeholder="Например: изменились планы"
                />
              </Field>
              <div className={styles.cancelAction}>
                <Button variant="danger" onClick={() => void submitCancel()} busy={cancelling}>
                  Отменить бронь
                </Button>
              </div>
            </section>
          )}
        </>
      )}
    </Modal>
  );
}
