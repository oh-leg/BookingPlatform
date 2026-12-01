import { useCallback, useEffect, useRef, useState } from 'react';
import { createNotificationConnection } from './connection';
import type { NotificationMessage } from './types';

/** Состояние соединения с хабом. */
export type NotificationHubStatus = 'idle' | 'connected' | 'reconnecting' | 'disconnected';

export interface NotificationHubState {
  status: NotificationHubStatus;
  /** Идентификатор соединения на сервере — для диагностики. */
  connectionId: string | null;
  /** Лента последних уведомлений, новые сверху. */
  notifications: NotificationMessage[];
  /** Текст ошибки соединения, если она есть. */
  error: string | null;
}

export interface UseNotificationHubResult extends NotificationHubState {
  /** Очищает ленту уведомлений. */
  clear: () => void;
}

/** Сколько уведомлений держим в памяти: лента диагностическая, а не архив. */
const MAX_NOTIFICATIONS = 20;

const IDLE_STATE: NotificationHubState = {
  status: 'idle',
  connectionId: null,
  notifications: [],
  error: null
};

/**
 * Подписка на SignalR-хаб NotificationService.
 *
 * Соединение живёт столько, сколько передан access token: без сессии подписки нет.
 * Токен читается через ref, поэтому автоматическое переподключение берёт актуальный,
 * а не тот, что был на момент создания соединения.
 */
export function useNotificationHub(accessToken: string | null): UseNotificationHubResult {
  const [state, setState] = useState<NotificationHubState>(IDLE_STATE);

  const tokenRef = useRef(accessToken);
  useEffect(() => {
    tokenRef.current = accessToken;
  }, [accessToken]);

  const enabled = accessToken !== null;

  useEffect(() => {
    // Без сессии подписываться нечем: в этот момент панель уведомлений не рендерится.
    if (!enabled) return;

    // Флаг защищает от обновления состояния после размонтирования:
    // stop() в cleanup тоже вызывает onclose.
    let disposed = false;

    const connection = createNotificationConnection({
      accessToken: () => tokenRef.current,
      onNotification: (message) => {
        if (disposed) return;

        setState((previous) => ({
          ...previous,
          notifications: [message, ...previous.notifications].slice(0, MAX_NOTIFICATIONS)
        }));
      }
    });

    const update = (patch: Partial<NotificationHubState>): void => {
      if (disposed) return;
      setState((previous) => ({ ...previous, ...patch }));
    };

    connection.onreconnecting(() => update({ status: 'reconnecting', error: null }));
    connection.onreconnected(() =>
      update({ status: 'connected', connectionId: connection.connectionId ?? null, error: null })
    );
    connection.onclose((error) =>
      update({
        status: 'disconnected',
        connectionId: null,
        error: error === undefined ? null : `Соединение закрыто: ${error.message}`
      })
    );

    void connection
      .start()
      .then(() => update({ status: 'connected', connectionId: connection.connectionId ?? null, error: null }))
      .catch((error: unknown) => {
        update({
          status: 'disconnected',
          connectionId: null,
          error: error instanceof Error ? error.message : String(error)
        });
      });

    return () => {
      disposed = true;
      void connection.stop();
    };
  }, [enabled]);

  const clear = useCallback(() => {
    setState((previous) => ({ ...previous, notifications: [] }));
  }, []);

  return { ...state, clear };
}
