import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, createBooking, toErrorMessage } from '../../api';
import type { BookingDto, ResourceOfferDto } from '../../api';
import { Alert, Button, Icon, Modal, StatusBadge, Textarea } from '../../components';
import { formatDate, formatDuration, formatMoney, formatTime } from '../../lib/format';
import styles from './BookingDialog.module.css';

export interface BookingDialogProps {
  resourceId: string;
  resourceName: string;
  offer: ResourceOfferDto;
  /** Начало слота ровно в том виде, в котором его вернул BookingService (UTC). */
  startAt: string;
  token: string;
  onClose: () => void;
  /** Вызывается после успешного создания брони: страница перезапрашивает слоты. */
  onBooked: () => void;
}

/**
 * Подтверждение брони: сводка выбранного слота, комментарий и вызов API.
 *
 * Ошибки сервиса показываются человеческим текстом: 409 означает, что слот
 * успели занять (или он выпал из сетки), 400 — некорректное время.
 */
export function BookingDialog({
  resourceId,
  resourceName,
  offer,
  startAt,
  token,
  onClose,
  onBooked
}: BookingDialogProps) {
  const navigate = useNavigate();
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<BookingDto | null>(null);

  const submit = async (): Promise<void> => {
    setSubmitting(true);
    setError(null);

    try {
      const booking = await createBooking(
        {
          resourceId,
          offerId: offer.id,
          startAt,
          comment: comment.trim() === '' ? null : comment.trim()
        },
        token
      );

      setCreated(booking);
      onBooked();
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 409) {
        setError(
          `${requestError.message} Вероятно, слот уже заняли — обновите список свободного времени.`
        );
      } else if (requestError instanceof ApiError && requestError.status === 400) {
        setError(requestError.message);
      } else {
        setError(toErrorMessage(requestError));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (created !== null) {
    return (
      <Modal
        title="Бронь создана"
        onClose={onClose}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              Закрыть
            </Button>
            <Button onClick={() => navigate('/bookings')}>Мои брони</Button>
          </>
        }
      >
        <div className={styles.success}>
          <Icon name="checkCircle" size={26} />
          <div>
            <p className={styles.successTitle}>{created.offerName}</p>
            <p className={styles.successText}>
              {formatDate(created.startAt)} в {formatTime(created.startAt)}
            </p>
          </div>
          <StatusBadge status={created.status} />
        </div>

        <dl className={styles.summary}>
          <dt>Ресурс</dt>
          <dd>{resourceName}</dd>
          <dt>Стоимость</dt>
          <dd>{formatMoney(created.price, created.currency)}</dd>
          <dt>Номер брони</dt>
          <dd className={styles.uuid}>{created.id}</dd>
        </dl>

        {created.status === 'Pending' && (
          <Alert tone="warning">
            Услуга требует подтверждения: администратор активирует бронь, после чего она станет
            подтверждённой.
          </Alert>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      title="Подтверждение брони"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Отмена
          </Button>
          <Button onClick={() => void submit()} busy={submitting}>
            Забронировать
          </Button>
        </>
      }
    >
      <dl className={styles.summary}>
        <dt>Ресурс</dt>
        <dd>{resourceName}</dd>
        <dt>Услуга</dt>
        <dd>{offer.name}</dd>
        <dt>Дата и время</dt>
        <dd>
          {formatDate(startAt)}, {formatTime(startAt)} · {formatDuration(offer.durationMinutes)}
        </dd>
        <dt>Стоимость</dt>
        <dd>{formatMoney(offer.price, offer.currency)}</dd>
      </dl>

      {offer.requiresConfirmation && (
        <Alert tone="info">
          Услуга требует подтверждения администратором — бронь создастся в статусе «Ожидает».
        </Alert>
      )}

      {error !== null && <Alert tone="error">{error}</Alert>}

      <label className={styles.commentLabel} htmlFor="booking-comment">
        Комментарий
        <Textarea
          id="booking-comment"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Например: нужен проектор и маркерная доска"
          maxLength={500}
        />
      </label>
    </Modal>
  );
}
