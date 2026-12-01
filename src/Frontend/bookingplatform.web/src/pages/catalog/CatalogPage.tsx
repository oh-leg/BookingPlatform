import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listResources } from '../../api';
import { useAuth } from '../../auth';
import {
  Alert,
  Button,
  Checkbox,
  EmptyState,
  Icon,
  Select,
  Spinner
} from '../../components';
import { useAsyncData } from '../../lib/useAsyncData';
import { ResourceCard } from './ResourceCard';
import styles from './CatalogPage.module.css';

/**
 * Каталог ресурсов — стартовая страница и единственный публичный экран.
 *
 * Сервис отдаёт весь список целиком (без пагинации и фильтров), поэтому поиск,
 * фильтр по типу и по активности выполняются на клиенте.
 */
export function CatalogPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const { data, status: loadStatus, error, reload } = useAsyncData('resources', (signal) =>
    listResources(signal)
  );

  const [query, setQuery] = useState('');
  const [typeName, setTypeName] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);

  const resources = useMemo(() => data ?? [], [data]);

  const types = useMemo(() => {
    const names = new Set(resources.map((resource) => resource.resourceType.name));
    return [...names].sort((left, right) => left.localeCompare(right, 'ru'));
  }, [resources]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return resources.filter((resource) => {
      if (onlyActive && !resource.isActive) return false;
      if (typeName !== '' && resource.resourceType.name !== typeName) return false;
      if (needle === '') return true;

      const haystack = [
        resource.name,
        resource.description ?? '',
        resource.location ?? '',
        resource.resourceType.name,
        ...resource.offers.map((offer) => offer.name)
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(needle);
    });
  }, [resources, query, typeName, onlyActive]);

  const createAction =
    status === 'authenticated' ? (
      <Button onClick={() => navigate('/manage')}>
        <Icon name="plus" size={14} /> Создать ресурс
      </Button>
    ) : (
      <Button onClick={() => void login('/manage')}>Войти и создать ресурс</Button>
    );

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.brand}>Каталог</p>
        <h1 className={styles.title}>Забронируйте время в пару кликов</h1>
        <p className={styles.lead}>
          Переговорные, оборудование и специалисты. Свободные слоты рассчитываются по
          расписанию услуг — без звонков и переписки.
        </p>
      </header>

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Icon name="search" size={16} />
          <input
            className={styles.searchInput}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Название, адрес или услуга"
            aria-label="Поиск по каталогу"
          />
        </label>

        <div className={styles.typeSelect}>
          <Select
            value={typeName}
            onChange={(event) => setTypeName(event.target.value)}
            aria-label="Тип ресурса"
          >
            <option value="">Все типы</option>
            {types.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </div>

        <Checkbox
          label="Только активные"
          checked={onlyActive}
          onChange={(event) => setOnlyActive(event.target.checked)}
        />

        <Button variant="secondary" onClick={reload} disabled={loadStatus === 'loading'}>
          <Icon name="refresh" size={14} /> Обновить
        </Button>
      </div>

      {loadStatus === 'loading' && resources.length === 0 && (
        <Spinner label="Загружаем каталог…" />
      )}

      {loadStatus === 'error' && (
        <Alert tone="error" title="Не удалось загрузить каталог">
          {error}
          <div className={styles.retry}>
            <Button variant="secondary" onClick={reload}>
              Повторить
            </Button>
          </div>
        </Alert>
      )}

      {loadStatus === 'success' && resources.length === 0 && (
        <EmptyState
          icon="calendar"
          title="В каталоге пока нет ресурсов"
          description="Ресурс появится здесь, когда его создадут и добавят хотя бы одну услугу с расписанием."
          action={createAction}
        />
      )}

      {resources.length > 0 && (
        <>
          <p className={styles.count}>
            {filtered.length === resources.length
              ? `Всего ресурсов: ${resources.length}`
              : `Найдено: ${filtered.length} из ${resources.length}`}
          </p>

          {filtered.length === 0 ? (
            <EmptyState
              icon="search"
              title="Ничего не найдено"
              description="Попробуйте изменить запрос или сбросить фильтры."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('');
                    setTypeName('');
                    setOnlyActive(false);
                  }}
                >
                  Сбросить фильтры
                </Button>
              }
            />
          ) : (
            <ul className={styles.grid}>
              {filtered.map((resource) => (
                <li key={resource.id}>
                  <ResourceCard resource={resource} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
