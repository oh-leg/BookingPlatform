import { Link } from 'react-router-dom';
import type { ResourceDto } from '../../api';
import { Badge, Icon } from '../../components';
import { activeOffers, formatMoney, minOfferPrice } from '../../lib/format';
import styles from './ResourceCard.module.css';

export interface ResourceCardProps {
  resource: ResourceDto;
}

/** Карточка ресурса в каталоге: тип, название, адрес, цена «от» и переход к деталям. */
export function ResourceCard({ resource }: ResourceCardProps) {
  const offers = activeOffers(resource);
  const cheapest = minOfferPrice(resource);

  return (
    <Link to={`/resources/${resource.id}`} className={styles.card}>
      <div className={styles.top}>
        <Badge tone="info">
          <Icon name="tag" size={12} />
          {resource.resourceType.name}
        </Badge>
        {!resource.isActive && <Badge tone="danger">Неактивен</Badge>}
      </div>

      <h2 className={styles.name}>{resource.name}</h2>

      {resource.description !== null && <p className={styles.description}>{resource.description}</p>}

      <ul className={styles.meta}>
        {resource.location !== null && (
          <li>
            <Icon name="mapPin" size={13} />
            {resource.location}
          </li>
        )}
        {resource.capacity !== null && (
          <li>
            <Icon name="users" size={13} />
            до {resource.capacity} чел.
          </li>
        )}
        <li>
          <Icon name="clock" size={13} />
          {offers.length === 0
            ? 'услуги не заданы'
            : `${offers.length} ${pluralizeOffers(offers.length)}`}
        </li>
      </ul>

      <div className={styles.bottom}>
        <span className={styles.price}>
          {cheapest === null
            ? 'Цена не задана'
            : `от ${formatMoney(cheapest.price, cheapest.currency)}`}
        </span>
        <span className={styles.more}>
          Подробнее
          <Icon name="arrowRight" size={14} />
        </span>
      </div>
    </Link>
  );
}

/** Русское склонение слова «услуга» для счётчика. */
function pluralizeOffers(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) return 'услуга';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'услуги';
  return 'услуг';
}
