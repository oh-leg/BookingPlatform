using BookingPlatform.Shared.Notifications;

namespace BookingPlatform.NotificationService.Hubs;

/// <summary>
/// Типизированный контракт «сервер → клиент».
/// Методы интерфейса вызываются через <c>IHubContext&lt;NotificationHub, INotificationClient&gt;</c>,
/// а в браузере регистрируются одноимёнными обработчиками SignalR.
/// </summary>
public interface INotificationClient
{
    /// <summary>Доставляет уведомление подключённому клиенту.</summary>
    Task ReceiveNotification(NotificationMessage message);
}
