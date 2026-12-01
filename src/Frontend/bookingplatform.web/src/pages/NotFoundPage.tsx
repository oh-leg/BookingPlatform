import { Link } from 'react-router-dom';
import { EmptyState } from '../components';
import styles from './NotFoundPage.module.css';

/** Страница для неизвестного адреса: возвращает пользователя в каталог. */
export function NotFoundPage() {
  return (
    <div className={styles.page}>
      <EmptyState
        icon="search"
        title="Страница не найдена"
        description="Возможно, ссылка устарела или в адресе опечатка."
        action={<Link to="/">Перейти в каталог</Link>}
      />
    </div>
  );
}
