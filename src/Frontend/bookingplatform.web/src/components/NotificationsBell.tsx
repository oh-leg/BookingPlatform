import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, sendTestNotification, toErrorMessage } from '../api';
import { classNames } from '../lib/classNames';
import { useNotificationHub } from '../realtime';
import type { NotificationHubStatus } from '../realtime';
import { Button } from './Button';
import { Icon } from './Icon';
import styles from './NotificationsBell.module.css';

const SESSION_EXPIRED_MESSAGE = 'Сессия истекла — войдите заново.';

const STATUS_LABEL: Record<NotificationHubStatus, string> = {
  idle: 'Подключение…',
  connected: 'На связи',
  reconnecting: 'Переподключение…',
  disconnected: 'Нет связи'
};

export interface NotificationsBellProps {
  /** Access token активной сессии: без него подписка на хаб не создаётся. */
  accessToken: string;
  /** Реакция на 401 от шлюза: сессия считается истёкшей. */
  onSessionExpired: (message: string) => void;
}

/**
 * Колокольчик с живой лентой уведомлений NotificationService.
 *
 * Соединение держит SignalR-хаб /notificationHub (через YARP-шлюз); кнопка
 * «Тест» проходит весь путь SPA → шлюз → NotificationService → хаб → лента.
 */
export function NotificationsBell({ accessToken, onSessionExpired }: NotificationsBellProps) {
  const { status, notifications, error, clear } = useNotificationHub(accessToken);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Закрытие по клику вне панели: обычное поведение выпадающего меню.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent): void => {
      if (wrapRef.current !== null && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const sendTest = useCallback(async (): Promise<void> => {
    setSending(true);
    setSendError(null);

    try {
      await sendTestNotification(accessToken);
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        onSessionExpired(SESSION_EXPIRED_MESSAGE);
        return;
      }

      setSendError(toErrorMessage(requestError));
    } finally {
      setSending(false);
    }
  }, [accessToken, onSessionExpired]);

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.bell}
        onClick={() => setOpen((value) => !value)}
        aria-label={`Уведомления: ${notifications.length}`}
        aria-expanded={open}
      >
        <Icon name="bell" size={18} />
        {notifications.length > 0 && (
          <span className={styles.counter}>{notifications.length}</span>
        )}
      </button>

      {open && (
        <div className={styles.panel} role="region" aria-label="Уведомления">
          <header className={styles.header}>
            <p className={styles.title}>Уведомления</p>
            <span className={styles.status}>
              <span className={classNames(styles.dot, styles[status])} aria-hidden="true" />
              {STATUS_LABEL[status]}
            </span>
          </header>

          {error !== null && <p className={styles.alert}>{error}</p>}
          {sendError !== null && <p className={styles.alert}>{sendError}</p>}

          {notifications.length === 0 ? (
            <p className={styles.empty}>Событий пока нет.</p>
          ) : (
            <ul className={styles.list}>
              {notifications.map((notification) => (
                <li key={notification.id} className={styles.item}>
                  <p className={styles.itemTitle}>{notification.title}</p>
                  <p className={styles.itemText}>{notification.text}</p>
                  <p className={styles.itemMeta}>{formatTime(notification.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}

          <footer className={styles.footer}>
            <Button onClick={() => void sendTest()} busy={sending}>
              Тест
            </Button>
            <Button variant="secondary" onClick={clear} disabled={notifications.length === 0}>
              Очистить
            </Button>
          </footer>
        </div>
      )}
    </div>
  );
}

/** Время события в локальной зоне; некорректную дату показываем как пришла. */
function formatTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString('ru-RU');
}
