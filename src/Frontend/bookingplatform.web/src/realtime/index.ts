/** Слой realtime: подключение к SignalR-хабу NotificationService. */
export { NOTIFICATION_HUB_PATH, createNotificationConnection } from './connection';
export type { NotificationConnectionHandlers } from './connection';

export { useNotificationHub } from './useNotificationHub';
export type { NotificationHubState, NotificationHubStatus, UseNotificationHubResult } from './useNotificationHub';

export type { NotificationMessage } from './types';
