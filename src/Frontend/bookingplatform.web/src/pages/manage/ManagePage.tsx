import { useState } from 'react';
import {
  activateResource,
  addOffer,
  addOfferSchedule,
  createResource,
  deactivateResource,
  listResources
} from '../../api';
import type { ResourceDto } from '../../api';
import { useAuth } from '../../auth';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Icon,
  Select,
  Spinner,
  TextInput,
  Textarea
} from '../../components';
import {
  formatDuration,
  formatMoney,
  formatTimeOnly,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER
} from '../../lib/format';
import { useAsyncData } from '../../lib/useAsyncData';
import styles from './ManagePage.module.css';

interface ResourceForm {
  typeName: string;
  name: string;
  description: string;
  location: string;
  capacity: string;
}

interface OfferForm {
  name: string;
  description: string;
  durationMinutes: string;
  price: string;
  currency: string;
  bufferBefore: string;
  bufferAfter: string;
  cancellationHours: string;
  requiresConfirmation: boolean;
}

interface ScheduleForm {
  /** .NET DayOfWeek выбранных дней. */
  days: number[];
  startTime: string;
  endTime: string;
}

const EMPTY_RESOURCE_FORM: ResourceForm = {
  typeName: '',
  name: '',
  description: '',
  location: '',
  capacity: ''
};

const EMPTY_OFFER_FORM: OfferForm = {
  name: '',
  description: '',
  durationMinutes: '60',
  price: '1500',
  currency: 'RUB',
  bufferBefore: '0',
  bufferAfter: '0',
  cancellationHours: '0',
  requiresConfirmation: false
};

const DEFAULT_SCHEDULE_FORM: ScheduleForm = {
  days: [1, 2, 3, 4, 5],
  startTime: '09:00',
  endTime: '18:00'
};

type Notice = { tone: 'success' | 'error'; text: string } | null;

/** Целое неотрицательное число из поля ввода; null — если поле пустое или некорректное. */
function parseInteger(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

/**
 * Управление каталогом: создание ресурса, услуг и недельного расписания.
 *
 * Без этой цепочки (ресурс → услуга → расписание) слоты рассчитать не из чего,
 * поэтому экран закрывает потребность «наполнить систему» без ручных curl-запросов.
 */
export function ManagePage() {
  const { accessToken } = useAuth();
  const token = accessToken ?? '';

  const resourcesState = useAsyncData('resources', (signal) => listResources(signal));
  const resources = resourcesState.data ?? [];

  const [selectedId, setSelectedId] = useState('');
  const [selectedOfferId, setSelectedOfferId] = useState('');
  const [resourceForm, setResourceForm] = useState<ResourceForm>(EMPTY_RESOURCE_FORM);
  const [offerForm, setOfferForm] = useState<OfferForm>(EMPTY_OFFER_FORM);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(DEFAULT_SCHEDULE_FORM);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState<'resource' | 'offer' | 'schedule' | 'toggle' | null>(null);

  // Первый ресурс и его первая услуга — значения по умолчанию, производные от списка:
  // так не нужен эффект, синхронизирующий выбор с загруженными данными.
  const resource: ResourceDto | null =
    resources.find((item) => item.id === selectedId) ?? resources[0] ?? null;

  const offer = resource?.offers.find((item) => item.id === selectedOfferId) ?? resource?.offers[0] ?? null;

  const submitCreateResource = async (): Promise<void> => {
    setNotice(null);

    if (resourceForm.typeName.trim() === '' || resourceForm.name.trim() === '') {
      setNotice({ tone: 'error', text: 'Заполните тип и название ресурса.' });
      return;
    }

    setBusy('resource');

    try {
      const capacity = resourceForm.capacity.trim() === '' ? null : parseInteger(resourceForm.capacity);

      if (resourceForm.capacity.trim() !== '' && (capacity === null || capacity <= 0)) {
        setNotice({ tone: 'error', text: 'Вместимость должна быть целым числом больше нуля.' });
        return;
      }

      const id = await createResource(
        {
          resourceTypeName: resourceForm.typeName.trim(),
          name: resourceForm.name.trim(),
          description: resourceForm.description.trim() === '' ? null : resourceForm.description.trim(),
          location: resourceForm.location.trim() === '' ? null : resourceForm.location.trim(),
          capacity
        },
        token
      );

      setResourceForm(EMPTY_RESOURCE_FORM);
      setSelectedId(id);
      setNotice({
        tone: 'success',
        text: 'Ресурс создан. Теперь добавьте услугу и расписание — без них слоты не появятся.'
      });
      resourcesState.reload();
    } catch (error) {
      setNotice({ tone: 'error', text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  };

  const submitCreateOffer = async (): Promise<void> => {
    setNotice(null);

    if (resource === null) return;

    const duration = parseInteger(offerForm.durationMinutes);
    const price = Number(offerForm.price);
    const bufferBefore = parseInteger(offerForm.bufferBefore) ?? 0;
    const bufferAfter = parseInteger(offerForm.bufferAfter) ?? 0;
    const cancellationHours = parseInteger(offerForm.cancellationHours) ?? 0;

    if (offerForm.name.trim() === '') {
      setNotice({ tone: 'error', text: 'Укажите название услуги.' });
      return;
    }

    if (duration === null || duration <= 0) {
      setNotice({ tone: 'error', text: 'Длительность должна быть целым числом больше нуля.' });
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setNotice({ tone: 'error', text: 'Цена должна быть неотрицательным числом.' });
      return;
    }

    if (offerForm.currency.trim() === '') {
      setNotice({ tone: 'error', text: 'Укажите валюту (например, RUB).' });
      return;
    }

    setBusy('offer');

    try {
      await addOffer(
        resource.id,
        {
          name: offerForm.name.trim(),
          description: offerForm.description.trim() === '' ? null : offerForm.description.trim(),
          durationMinutes: duration,
          price,
          currency: offerForm.currency.trim().toUpperCase(),
          bufferBeforeMinutes: bufferBefore,
          bufferAfterMinutes: bufferAfter,
          cancellationDeadlineHours: cancellationHours,
          requiresConfirmation: offerForm.requiresConfirmation
        },
        token
      );

      setOfferForm(EMPTY_OFFER_FORM);
      setNotice({ tone: 'success', text: 'Услуга добавлена. Осталось задать расписание.' });
      resourcesState.reload();
    } catch (error) {
      setNotice({ tone: 'error', text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  };

  const submitSchedule = async (): Promise<void> => {
    setNotice(null);

    if (resource === null || offer === null) {
      setNotice({ tone: 'error', text: 'Выберите ресурс и услугу.' });
      return;
    }

    if (scheduleForm.days.length === 0) {
      setNotice({ tone: 'error', text: 'Отметьте хотя бы один день недели.' });
      return;
    }

    if (scheduleForm.endTime <= scheduleForm.startTime) {
      setNotice({ tone: 'error', text: 'Время окончания должно быть позже начала.' });
      return;
    }

    setBusy('schedule');

    try {
      const errors: string[] = [];
      let created = 0;

      for (const day of scheduleForm.days) {
        try {
          await addOfferSchedule(
            resource.id,
            offer.id,
            {
              dayOfWeek: day,
              startTime: `${scheduleForm.startTime}:00`,
              endTime: `${scheduleForm.endTime}:00`
            },
            token
          );
          created += 1;
        } catch (error) {
          errors.push(`${WEEKDAY_LABELS[day]}: ${errorMessage(error)}`);
        }
      }

      resourcesState.reload();

      if (errors.length === 0) {
        setNotice({
          tone: 'success',
          text: `Расписание добавлено: ${created} ${pluralize(created, 'интервал', 'интервала', 'интервалов')}.`
        });
      } else {
        setNotice({
          tone: 'error',
          text: `Добавлено интервалов: ${created}. Не удалось: ${errors.join('; ')}`
        });
      }
    } finally {
      setBusy(null);
    }
  };

  const toggleActive = async (): Promise<void> => {
    if (resource === null) return;

    setBusy('toggle');
    setNotice(null);

    try {
      if (resource.isActive) {
        await deactivateResource(resource.id, token);
      } else {
        await activateResource(resource.id, token);
      }

      resourcesState.reload();
    } catch (error) {
      setNotice({ tone: 'error', text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  };

  const toggleDay = (day: number): void => {
    setScheduleForm((previous) => ({
      ...previous,
      days: previous.days.includes(day)
        ? previous.days.filter((value) => value !== day)
        : [...previous.days, day].sort((left, right) => WEEKDAY_ORDER.indexOf(left) - WEEKDAY_ORDER.indexOf(right))
    }));
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>Ресурсы</h1>
          <p className={styles.lead}>
            Создайте ресурс, добавьте услугу и недельное расписание — после этого в каталоге
            появятся свободные слоты для бронирования.
          </p>
        </div>
      </header>

      {notice !== null && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <div className={styles.columns}>
        <div className={styles.column}>
          <Card title="Выбранный ресурс" description="Действия применяются к выбранному ресурсу.">
            {resourcesState.status === 'loading' && resources.length === 0 && (
              <Spinner label="Загружаем ресурсы…" />
            )}

            {resourcesState.status === 'error' && (
              <Alert tone="error">
                {resourcesState.error}
                <div className={styles.retry}>
                  <Button variant="secondary" onClick={resourcesState.reload}>
                    Повторить
                  </Button>
                </div>
              </Alert>
            )}

            {resourcesState.status === 'success' && resources.length === 0 && (
              <EmptyState
                icon="calendar"
                title="Ресурсов пока нет"
                description="Создайте первый ресурс формой справа — он сразу появится в каталоге."
              />
            )}

            {resources.length > 0 && (
              <>
                <Field label="Ресурс" htmlFor="manage-resource">
                  <Select
                    id="manage-resource"
                    value={resource?.id ?? ''}
                    onChange={(event) => setSelectedId(event.target.value)}
                  >
                    {resources.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {item.resourceType.name}
                      </option>
                    ))}
                  </Select>
                </Field>

                {resource !== null && (
                  <div className={styles.resourceInfo}>
                    <div className={styles.resourceHead}>
                      <div>
                        <p className={styles.resourceName}>{resource.name}</p>
                        <p className={styles.muted}>
                          {resource.resourceType.name}
                          {resource.location !== null && ` · ${resource.location}`}
                          {resource.capacity !== null && ` · до ${resource.capacity} чел.`}
                        </p>
                      </div>
                      {resource.isActive ? (
                        <Badge tone="success">Активен</Badge>
                      ) : (
                        <Badge tone="danger">Неактивен</Badge>
                      )}
                    </div>

                    <Button variant="secondary" onClick={() => void toggleActive()} busy={busy === 'toggle'}>
                      {resource.isActive ? 'Деактивировать' : 'Активировать'}
                    </Button>

                    <ul className={styles.offers}>
                      {resource.offers.length === 0 && (
                        <li className={styles.muted}>Услуг пока нет — добавьте её в блоке ниже.</li>
                      )}
                      {resource.offers.map((item) => (
                        <li key={item.id} className={styles.offerRow}>
                          <span className={styles.offerName}>{item.name}</span>
                          <span className={styles.offerMeta}>
                            {formatDuration(item.durationMinutes)} ·{' '}
                            {formatMoney(item.price, item.currency)} ·{' '}
                            {item.schedule.length === 0
                              ? 'без расписания'
                              : `${item.schedule.length} интервалов`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </Card>

          <Card
            title="Новый ресурс"
            description="Тип — свободный текст: он же используется как категория в каталоге."
          >
            <div className={styles.formGrid}>
              <Field label="Тип ресурса" htmlFor="resource-type">
                <TextInput
                  id="resource-type"
                  value={resourceForm.typeName}
                  onChange={(event) =>
                    setResourceForm((previous) => ({ ...previous, typeName: event.target.value }))
                  }
                  placeholder="Переговорная"
                  maxLength={100}
                />
              </Field>

              <Field label="Название" htmlFor="resource-name">
                <TextInput
                  id="resource-name"
                  value={resourceForm.name}
                  onChange={(event) =>
                    setResourceForm((previous) => ({ ...previous, name: event.target.value }))
                  }
                  placeholder="Переговорная «Альфа»"
                  maxLength={200}
                />
              </Field>

              <Field label="Описание" htmlFor="resource-description">
                <Textarea
                  id="resource-description"
                  value={resourceForm.description}
                  onChange={(event) =>
                    setResourceForm((previous) => ({ ...previous, description: event.target.value }))
                  }
                  placeholder="Доска, проектор, видеосвязь"
                  maxLength={500}
                />
              </Field>

              <div className={styles.twoColumns}>
                <Field label="Адрес" htmlFor="resource-location">
                  <TextInput
                    id="resource-location"
                    value={resourceForm.location}
                    onChange={(event) =>
                      setResourceForm((previous) => ({ ...previous, location: event.target.value }))
                    }
                    placeholder="Москва, ул. Ленина, 10"
                    maxLength={200}
                  />
                </Field>

                <Field label="Вместимость" htmlFor="resource-capacity" hint="Человек, необязательно">
                  <TextInput
                    id="resource-capacity"
                    type="number"
                    min={1}
                    value={resourceForm.capacity}
                    onChange={(event) =>
                      setResourceForm((previous) => ({ ...previous, capacity: event.target.value }))
                    }
                  />
                </Field>
              </div>
            </div>

            <div className={styles.formActions}>
              <Button onClick={() => void submitCreateResource()} busy={busy === 'resource'}>
                <Icon name="plus" size={14} /> Создать ресурс
              </Button>
            </div>
          </Card>
        </div>

        <div className={styles.column}>
          <Card
            title="Новая услуга"
            description="Длительность и цена определяют сетку слотов и стоимость брони."
          >
            <div className={styles.formGrid}>
              <Field label="Название" htmlFor="offer-name">
                <TextInput
                  id="offer-name"
                  value={offerForm.name}
                  onChange={(event) =>
                    setOfferForm((previous) => ({ ...previous, name: event.target.value }))
                  }
                  placeholder="Аренда на час"
                  maxLength={200}
                />
              </Field>

              <Field label="Описание" htmlFor="offer-description">
                <Textarea
                  id="offer-description"
                  value={offerForm.description}
                  onChange={(event) =>
                    setOfferForm((previous) => ({ ...previous, description: event.target.value }))
                  }
                  maxLength={500}
                />
              </Field>

              <div className={styles.twoColumns}>
                <Field label="Длительность, мин" htmlFor="offer-duration">
                  <TextInput
                    id="offer-duration"
                    type="number"
                    min={1}
                    step={15}
                    value={offerForm.durationMinutes}
                    onChange={(event) =>
                      setOfferForm((previous) => ({
                        ...previous,
                        durationMinutes: event.target.value
                      }))
                    }
                  />
                </Field>

                <Field label="Цена" htmlFor="offer-price">
                  <TextInput
                    id="offer-price"
                    type="number"
                    min={0}
                    step={100}
                    value={offerForm.price}
                    onChange={(event) =>
                      setOfferForm((previous) => ({ ...previous, price: event.target.value }))
                    }
                  />
                </Field>

                <Field label="Валюта" htmlFor="offer-currency">
                  <TextInput
                    id="offer-currency"
                    value={offerForm.currency}
                    onChange={(event) =>
                      setOfferForm((previous) => ({ ...previous, currency: event.target.value }))
                    }
                    maxLength={3}
                  />
                </Field>
              </div>

              <div className={styles.twoColumns}>
                <Field label="Буфер до, мин" htmlFor="offer-buffer-before">
                  <TextInput
                    id="offer-buffer-before"
                    type="number"
                    min={0}
                    step={5}
                    value={offerForm.bufferBefore}
                    onChange={(event) =>
                      setOfferForm((previous) => ({ ...previous, bufferBefore: event.target.value }))
                    }
                  />
                </Field>

                <Field label="Буфер после, мин" htmlFor="offer-buffer-after">
                  <TextInput
                    id="offer-buffer-after"
                    type="number"
                    min={0}
                    step={5}
                    value={offerForm.bufferAfter}
                    onChange={(event) =>
                      setOfferForm((previous) => ({ ...previous, bufferAfter: event.target.value }))
                    }
                  />
                </Field>

                <Field label="Отмена не позднее, ч" htmlFor="offer-cancellation">
                  <TextInput
                    id="offer-cancellation"
                    type="number"
                    min={0}
                    value={offerForm.cancellationHours}
                    onChange={(event) =>
                      setOfferForm((previous) => ({
                        ...previous,
                        cancellationHours: event.target.value
                      }))
                    }
                  />
                </Field>
              </div>

              <Checkbox
                label="Требует подтверждения администратором"
                checked={offerForm.requiresConfirmation}
                onChange={(event) =>
                  setOfferForm((previous) => ({
                    ...previous,
                    requiresConfirmation: event.target.checked
                  }))
                }
              />
            </div>

            <div className={styles.formActions}>
              <Button
                onClick={() => void submitCreateOffer()}
                busy={busy === 'offer'}
                disabled={resource === null}
              >
                <Icon name="plus" size={14} /> Добавить услугу
              </Button>
            </div>
          </Card>

          <Card
            title="Расписание услуги"
            description="Интервалы задаются в часовом поясе сервиса (Europe/Moscow)."
          >
            {offer === null ? (
              <p className={styles.muted}>Сначала добавьте услугу — расписание задаётся для неё.</p>
            ) : (
              <>
                <Field label="Услуга" htmlFor="schedule-offer">
                  <Select
                    id="schedule-offer"
                    value={offer?.id ?? ''}
                    onChange={(event) => setSelectedOfferId(event.target.value)}
                  >
                    {resource?.offers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Select>
                </Field>

                <div className={styles.days}>
                  {WEEKDAY_ORDER.map((day) => (
                    <Checkbox
                      key={day}
                      label={WEEKDAY_LABELS[day]}
                      checked={scheduleForm.days.includes(day)}
                      onChange={() => toggleDay(day)}
                    />
                  ))}
                </div>

                <div className={styles.twoColumns}>
                  <Field label="Начало" htmlFor="schedule-start">
                    <TextInput
                      id="schedule-start"
                      type="time"
                      step={900}
                      value={scheduleForm.startTime}
                      onChange={(event) =>
                        setScheduleForm((previous) => ({
                          ...previous,
                          startTime: event.target.value === '' ? previous.startTime : event.target.value
                        }))
                      }
                    />
                  </Field>

                  <Field label="Окончание" htmlFor="schedule-end">
                    <TextInput
                      id="schedule-end"
                      type="time"
                      step={900}
                      value={scheduleForm.endTime}
                      onChange={(event) =>
                        setScheduleForm((previous) => ({
                          ...previous,
                          endTime: event.target.value === '' ? previous.endTime : event.target.value
                        }))
                      }
                    />
                  </Field>
                </div>

                {offer.schedule.length > 0 && (
                  <ul className={styles.scheduleList}>
                    {offer.schedule
                      .slice()
                      .sort((left, right) => left.dayOfWeek - right.dayOfWeek)
                      .map((item) => (
                        <li key={item.id}>
                          <strong>{WEEKDAY_LABELS[item.dayOfWeek]}</strong>{' '}
                          {formatTimeOnly(item.startTime)}–{formatTimeOnly(item.endTime)}
                        </li>
                      ))}
                  </ul>
                )}

                <div className={styles.formActions}>
                  <Button onClick={() => void submitSchedule()} busy={busy === 'schedule'}>
                    <Icon name="calendar" size={14} /> Добавить интервалы
                  </Button>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/** Текст ошибки из ApiError (ProblemDetails.detail) или любого исключения. */
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Русское склонение по числу. */
function pluralize(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
