import { useCallback, useState } from 'react';
import { ApiError, sendTestNotification, toErrorMessage } from '../../api';
import { Button, Card } from '../../components';
import { classNames } from '../../lib/classNames';
import { useNotificationHub } from '../../realtime';
import type { NotificationHubStatus } from '../../realtime';
import styles from './NotificationsPanel.module.css';

export interface NotificationsPanelProps {
  /** Access token активной сессии Keycloak. */
  accessToken: string | null;
  /** Реакция на 401 от шлюза: сессия считается истёкшей. */
  onSessionExpired: (message: string) => void;
}

const SESSION_EXPIRED_MESSAGE = 'Сессия истекла — войдите заново.';

const STATUS_LABEL: Record<NotificationHubStatus, string> = {
  idle: 'Подключение…',
  connected: 'Подключено',
  reconnecting: 'Переподключение…',
  disconnected: 'Нет соединения'
};

/**
 * Живая лента уведомлений.
 *
 * Соединение держит SignalR-хаб /notificationHub (через YARP-шлюз), а кнопка
 * «Тест уведомления» проходит весь путь: SPA → шлюз → NotificationService → хаб → лента.
 */
export function NotificationsPanel({ accessToken, onSessionExpired }: NotificationsPanelProps) {
  const { status, connectionId, notifications, error, clear } = useNotificationHub(accessToken);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const sendTest = useCallback(async (): Promise<void> => {
    if (accessToken === null) {
      onSessionExpired(SESSION_EXPIRED_MESSAGE);
      return;
    }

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
    <Card
      title="Уведомления"
      description="Живая лента событий NotificationService через SignalR-хаб /notificationHub."
    >
      <p className={styles.status}>
        <span className={classNames(styles.dot, styles[status])} aria-hidden="true" />
        <span>{STATUS_LABEL[status]}</span>
        {connectionId !== null && <span className={styles.connectionId}>{connectionId}</span>}
      </p>

      {error !== null && (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      )}

      {sendError !== null && (
        <p className={styles.alert} role="alert">
          {sendError}
        </p>
      )}

      <div className={styles.actions}>
        <Button onClick={() => void sendTest()} busy={sending}>
          {sending ? 'Отправка…' : 'Тест уведомления'}
        </Button>
        <Button variant="secondary" onClick={clear} disabled={notifications.length === 0}>
          Очистить
        </Button>
      </div>

      {notifications.length === 0 ? (
        <p className={styles.muted}>Уведомлений пока нет.</p>
      ) : (
        <ul className={styles.list}>
          {notifications.map((notification) => (
            <li key={notification.id} className={styles.item}>
              <p className={styles.itemTitle}>{notification.title}</p>
              <p className={styles.itemText}>{notification.text}</p>
              <p className={styles.itemMeta}>
                {formatTime(notification.createdAt)} · {notification.kind}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Время события в локальной зоне; некорректную дату показываем как пришла. */
function formatTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString('ru-RU');
}
