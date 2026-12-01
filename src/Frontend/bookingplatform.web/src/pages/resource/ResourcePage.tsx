import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getResource, listSlots } from '../../api';
import type { ResourceOfferDto, ResourceScheduleDto } from '../../api';
import { useAuth } from '../../auth';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Spinner,
  TextInput
} from '../../components';
import {
  activeOffers,
  addDays,
  browserTimeZone,
  formatDateLong,
  formatDuration,
  formatMoney,
  formatSlotTime,
  formatTimeOnly,
  SCHEDULE_TIMEZONE,
  todayIso,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER
} from '../../lib/format';
import { useAsyncData } from '../../lib/useAsyncData';
import { BookingDialog } from './BookingDialog';
import styles from './ResourcePage.module.css';

/** Максимальный период запроса слотов на стороне BookingService — 31 день. */
const MAX_SLOTS_RANGE_DAYS = 30;

/** Выбранный слот вместе с контекстом: услуга и дата, для которых он актуален. */
interface SlotSelection {
  offerId: string;
  date: string;
  startAt: string;
}

/**
 * Карточка ресурса: описание, услуги, недельное расписание и свободные слоты.
 *
 * Данные ресурса читаются анонимно, а слоты рассчитывает BookingService —
 * его эндпоинт требует токен, поэтому гостю вместо сетки показывается
 * приглашение войти.
 */
export function ResourcePage() {
  const { id } = useParams<{ id: string }>();
  const { status, accessToken, login } = useAuth();

  const resourceState = useAsyncData(
    `resource:${id ?? ''}`,
    (signal) => getResource(id ?? '', signal),
    { enabled: Boolean(id) }
  );

  const resource = resourceState.data;
  const [offerChoice, setOfferChoice] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso());
  const [selection, setSelection] = useState<SlotSelection | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Выбранная услуга: явный выбор пользователя, иначе первая действующая.
  const offer =
    resource?.offers.find((item) => item.id === offerChoice) ??
    (resource === null ? null : (activeOffers(resource)[0] ?? null));

  // Слот действителен только для той услуги и даты, для которых его выбрали:
  // смена услуги или даты сама сбрасывает выбор, без эффекта.
  const selectedStart =
    selection !== null &&
    offer !== null &&
    selection.offerId === offer.id &&
    selection.date === date
      ? selection.startAt
      : null;

  const token = accessToken;

  const slotsState = useAsyncData(
    `slots:${id ?? ''}:${offer?.id ?? ''}:${date}`,
    (signal) =>
      listSlots(
        {
          resourceId: id ?? '',
          offerId: offer?.id ?? '',
          from: date,
          to: date
        },
        token ?? '',
        signal
      ),
    { enabled: Boolean(token !== null && id !== undefined && offer !== null) }
  );

  const minDate = todayIso();
  const maxDate = addDays(minDate, MAX_SLOTS_RANGE_DAYS);

  if (resourceState.status === 'loading') {
    return (
      <div className={styles.page}>
        <Spinner label="Загружаем ресурс…" />
      </div>
    );
  }

  if (resourceState.status === 'error' || resourceState.status === 'idle') {
    return (
      <div className={styles.page}>
        <Alert tone="error" title="Ресурс недоступен">
          {resourceState.error}
          <div className={styles.retry}>
            <Button variant="secondary" onClick={resourceState.reload}>
              Повторить
            </Button>
          </div>
        </Alert>
        <Link to="/" className={styles.back}>
          <Icon name="arrowLeft" size={14} /> Вернуться в каталог
        </Link>
      </div>
    );
  }

  if (resource === null) {
    return (
      <div className={styles.page}>
        <EmptyState
          icon="search"
          title="Ресурс не найден"
          description="Возможно, он был удалён или ссылка устарела."
          action={<Link to="/">Перейти в каталог</Link>}
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Link to="/" className={styles.back}>
        <Icon name="arrowLeft" size={14} /> Каталог
      </Link>

      <header className={styles.head}>
        <div className={styles.badges}>
          <Badge tone="info">
            <Icon name="tag" size={12} />
            {resource.resourceType.name}
          </Badge>
          {resource.isActive ? (
            <Badge tone="success">Доступен для брони</Badge>
          ) : (
            <Badge tone="danger">Не принимает брони</Badge>
          )}
        </div>
        <h1 className={styles.title}>{resource.name}</h1>
        {resource.description !== null && <p className={styles.description}>{resource.description}</p>}
        <ul className={styles.meta}>
          {resource.location !== null && (
            <li>
              <Icon name="mapPin" size={14} />
              {resource.location}
            </li>
          )}
          {resource.capacity !== null && (
            <li>
              <Icon name="users" size={14} />
              до {resource.capacity} чел.
            </li>
          )}
        </ul>
      </header>

      <div className={styles.columns}>
        <div className={styles.left}>
          <Card title="Услуги" description="От услуги зависят длительность, цена и сетка слотов.">
            {resource.offers.length === 0 ? (
              <EmptyState
                icon="tag"
                title="У ресурса нет услуг"
                description="Пока не добавлена хотя бы одна услуга с расписанием, забронировать время нельзя."
              />
            ) : (
              <ul className={styles.offers}>
                {resource.offers.map((item) => (
                  <li key={item.id}>
                    <OfferOption
                      offer={item}
                      selected={item.id === offer?.id}
                      onSelect={() => setOfferChoice(item.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Расписание"
            description={
              offer === null
                ? 'Выберите услугу, чтобы увидеть её расписание.'
                : `Недельное расписание услуги, время указано в поясе ${SCHEDULE_TIMEZONE}.`
            }
          >
            <ScheduleTable schedule={offer?.schedule ?? []} />
          </Card>

          {resource.metadata !== null && Object.keys(resource.metadata).length > 0 && (
            <Card title="Дополнительно">
              <dl className={styles.metaList}>
                {Object.entries(resource.metadata).map(([key, value]) => (
                  <div key={key} className={styles.metaRow}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
        </div>

        <aside className={styles.right}>
          <Card title="Свободное время">
            <Field label="Дата" htmlFor="slot-date" hint={`Слоты показываются в поясе ${browserTimeZone()}.`}>
              <TextInput
                id="slot-date"
                type="date"
                value={date}
                min={minDate}
                max={maxDate}
                onChange={(event) => setDate(event.target.value === '' ? minDate : event.target.value)}
              />
            </Field>

            {status !== 'authenticated' && (
              <div className={styles.gate}>
                <p className={styles.gateText}>
                  Свободные слоты рассчитываются для авторизованных пользователей.
                </p>
                <Button onClick={() => void login(`/resources/${resource.id}`)}>Войти</Button>
              </div>
            )}

            {status === 'authenticated' && offer === null && (
              <p className={styles.muted}>Сначала выберите услугу.</p>
            )}

            {status === 'authenticated' && offer !== null && (
              <>
                {slotsState.status === 'loading' && <Spinner label="Считаем слоты…" />}

                {slotsState.status === 'error' && (
                  <Alert tone="error">
                    {slotsState.error}
                    <div className={styles.retry}>
                      <Button variant="secondary" onClick={slotsState.reload}>
                        Повторить
                      </Button>
                    </div>
                  </Alert>
                )}

                {slotsState.status === 'success' && slotsState.data !== null && (
                  slotsState.data.length === 0 ? (
                    <p className={styles.muted}>
                      На {formatDateLong(date)} свободных слотов нет. Проверьте расписание услуги или
                      выберите другую дату.
                    </p>
                  ) : (
                    <>
                      <p className={styles.slotsHint}>
                        {formatDateLong(date)} · {slotsState.data.length} слотов
                      </p>
                      <ul className={styles.slots}>
                        {slotsState.data.map((slot) => (
                          <li key={slot.startAt}>
                            <button
                              type="button"
                              className={styles.slot}
                              aria-pressed={selectedStart === slot.startAt}
                              onClick={() => {
                                if (offer === null) return;
                                setSelection({ offerId: offer.id, date, startAt: slot.startAt });
                                setDialogOpen(false);
                              }}
                            >
                              {formatSlotTime(slot.startAt)}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )
                )}

                {selectedStart !== null && (
                  <div className={styles.selection}>
                    <p>
                      Выбрано: <strong>{formatSlotTime(selectedStart)}</strong> ·{' '}
                      {formatDuration(offer.durationMinutes)} ·{' '}
                      {formatMoney(offer.price, offer.currency)}
                    </p>
                    <Button block onClick={() => setDialogOpen(true)}>
                      Забронировать
                    </Button>
                  </div>
                )}
              </>
            )}
          </Card>
        </aside>
      </div>

      {dialogOpen && selectedStart !== null && offer !== null && token !== null && (
        <BookingDialog
          resourceId={resource.id}
          resourceName={resource.name}
          offer={offer}
          startAt={selectedStart}
          token={token}
          onClose={() => {
            setDialogOpen(false);
            setSelection(null);
          }}
          onBooked={() => slotsState.reload()}
        />
      )}
    </div>
  );
}

/* ---------- Услуга ---------- */

function OfferOption({
  offer,
  selected,
  onSelect
}: {
  offer: ResourceOfferDto;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <label className={selected ? `${styles.offer} ${styles.offerSelected}` : styles.offer}>
      <input
        type="radio"
        name="offer"
        checked={selected}
        disabled={!offer.isActive}
        onChange={onSelect}
        className={styles.offerRadio}
      />
      <span className={styles.offerBody}>
        <span className={styles.offerTop}>
          <span className={styles.offerName}>{offer.name}</span>
          <span className={styles.offerPrice}>{formatMoney(offer.price, offer.currency)}</span>
        </span>
        <span className={styles.offerMeta}>
          <Icon name="clock" size={13} />
          {formatDuration(offer.durationMinutes)}
          {offer.requiresConfirmation && ' · требует подтверждения'}
          {!offer.isActive && ' · недоступна'}
        </span>
        {offer.description !== null && <span className={styles.offerDescription}>{offer.description}</span>}
      </span>
    </label>
  );
}

/* ---------- Расписание ---------- */

function ScheduleTable({ schedule }: { schedule: ResourceScheduleDto[] }) {
  const active = schedule.filter((item) => item.isActive);

  if (active.length === 0) {
    return (
      <p className={styles.muted}>
        Расписание не задано — слоты не рассчитываются. Добавьте интервалы в разделе «Ресурсы».
      </p>
    );
  }

  return (
    <ul className={styles.schedule}>
      {WEEKDAY_ORDER.map((day) => {
        const intervals = active.filter((item) => item.dayOfWeek === day);
        if (intervals.length === 0) return null;

        return (
          <li key={day} className={styles.scheduleRow}>
            <span className={styles.scheduleDay}>{WEEKDAY_LABELS[day]}</span>
            <span className={styles.scheduleTime}>
              {intervals
                .map((item) => `${formatTimeOnly(item.startTime)}–${formatTimeOnly(item.endTime)}`)
                .join(', ')}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
