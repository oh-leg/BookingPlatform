import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import { Alert, Button, Icon, NotificationsBell } from '../components';
import { classNames } from '../lib/classNames';
import styles from './AppShell.module.css';

/** Ссылка навигации с активным состоянием. */
function navLinkClass({ isActive }: { isActive: boolean }): string {
  return classNames(styles.link, isActive && styles.active);
}

/**
 * Оболочка приложения: шапка с навигацией и состоянием сессии, контейнер
 * страницы и подвал. Каталог доступен анонимно, поэтому шапка всегда
 * показывает либо профиль, либо кнопку входа.
 */
export function AppShell() {
  const { status, userName, accessToken, isAdmin, error, login, logout, endSession } = useAuth();

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            <Icon name="calendar" size={22} />
            Booking Platform
          </Link>

          <nav className={styles.nav} aria-label="Основная навигация">
            <NavLink to="/" end className={navLinkClass}>
              Каталог
            </NavLink>
            {status === 'authenticated' && (
              <NavLink to="/bookings" className={navLinkClass}>
                Мои брони
              </NavLink>
            )}
            {status === 'authenticated' && (
              <NavLink to="/manage" className={navLinkClass}>
                Ресурсы
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                Админ
              </NavLink>
            )}
          </nav>

          <div className={styles.actions}>
            {status === 'authenticated' && accessToken !== null && (
              <NotificationsBell accessToken={accessToken} onSessionExpired={endSession} />
            )}

            {status === 'authenticated' ? (
              <>
                <span className={styles.user} title={userName ?? undefined}>
                  <Icon name="user" size={14} />
                  <span className={styles.userName}>{userName ?? 'Профиль'}</span>
                  {isAdmin && <span className={styles.adminMark}>админ</span>}
                </span>
                <Button variant="secondary" onClick={() => void logout()}>
                  Выйти
                </Button>
              </>
            ) : (
              <Button onClick={() => void login()}>Войти</Button>
            )}
          </div>
        </div>

        {error !== null && (
          <div className={styles.errorWrap}>
            <Alert tone="error">{error}</Alert>
          </div>
        )}
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        Booking Platform — бронирование переговорных, оборудования и специалистов
      </footer>
    </div>
  );
}
