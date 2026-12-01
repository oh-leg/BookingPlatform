import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import type { HubConnection } from '@microsoft/signalr';
import type { NotificationMessage } from './types';

/**
 * Путь хаба: совпадает с MapHub в NotificationService, signalr-route шлюза
 * и httproute в deploy/k8s. Менять только вместе с ними.
 */
export const NOTIFICATION_HUB_PATH = '/notificationHub';

/** Имя метода INotificationClient.ReceiveNotification. */
const RECEIVE_NOTIFICATION = 'ReceiveNotification';

/** Паузы автоматического переподключения, мс: почти сразу, затем всё реже. */
const RECONNECT_DELAYS = [0, 2_000, 5_000, 10_000, 30_000];

export interface NotificationConnectionHandlers {
  /** Актуальный access token: вызывается на каждое (пере)подключение. */
  accessToken: () => string | null;
  /** Вызывается на каждое полученное уведомление. */
  onNotification: (message: NotificationMessage) => void;
}

/**
 * Собирает HubConnection к NotificationService.
 *
 * Токен передаётся через accessTokenFactory: браузер не умеет отправлять
 * Authorization на WebSocket-handshake, поэтому SignalR подставляет его в query
 * (?access_token=...), а сервер читает его в JwtBearerEvents.OnMessageReceived.
 */
export function createNotificationConnection(handlers: NotificationConnectionHandlers): HubConnection {
  const connection = new HubConnectionBuilder()
    .withUrl(NOTIFICATION_HUB_PATH, {
      accessTokenFactory: () => handlers.accessToken() ?? ''
    })
    .withAutomaticReconnect(RECONNECT_DELAYS)
    .configureLogging(import.meta.env.DEV ? LogLevel.Information : LogLevel.Warning)
    .build();

  connection.on(RECEIVE_NOTIFICATION, (message: NotificationMessage) => handlers.onNotification(message));

  return connection;
}
