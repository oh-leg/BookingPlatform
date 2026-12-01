import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, Card, Spinner, Alert } from '../components';
import { useAuth } from './context';
import styles from './RequireAuth.module.css';

export interface RequireAuthProps {
  children: ReactNode;
  /** Зачем нужен вход — подставляется в заглушку. */
  reason?: string;
  /** Дополнительно требуем роль booking-admin. */
  adminOnly?: boolean;
}

/**
 * Защита маршрута: гостю показывается приглашение войти, а не редирект.
 *
 * Так пользователь понимает, куда он попал и зачем нужен вход; после Keycloak
 * AuthProvider вернёт его на этот же адрес.
 */
export function RequireAuth({ children, reason, adminOnly = false }: RequireAuthProps) {
  const { status, isAdmin, error, login, logout } = useAuth();
  const location = useLocation();
  const returnTo = location.pathname + location.search;

  if (status === 'checking') {
    return (
      <div className={styles.page}>
        <Spinner label="Проверяем сессию…" />
      </div>
    );
  }

  if (status === 'anonymous') {
    return (
      <div className={styles.page}>
        <Card
          className={styles.card}
          title="Нужен вход"
          description={reason ?? 'Для этого действия нужна учётная запись.'}
        >
          {error !== null && <Alert tone="error">{error}</Alert>}
          <p className={styles.text}>
            Вход и пароль вводится на странице Keycloak — приложение их не видит и не хранит.
          </p>
          <div className={styles.actions}>
            <Button onClick={() => void login(returnTo)}>Войти</Button>
          </div>
        </Card>
      </div>
    );
  }

  if (adminOnly && !isAdmin) {
    return (
      <div className={styles.page}>
        <Card
          className={styles.card}
          title="Недостаточно прав"
          description="Раздел доступен только пользователям с ролью администратора бронирований (booking-admin)."
        >
          <p className={styles.text}>
            Текущая учётная запись не имеет этой роли. В демо-наборе Keycloak администратор —{' '}
            <strong>adminuser</strong>.
          </p>
          <div className={styles.actions}>
            <Button onClick={() => void logout()}>Войти другим пользователем</Button>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
