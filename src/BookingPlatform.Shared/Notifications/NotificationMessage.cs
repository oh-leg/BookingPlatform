namespace BookingPlatform.Shared.Notifications;

/// <summary>
/// Уведомление, которое NotificationService отправляет в браузер по SignalR.
/// Контракт лежит в Shared, чтобы источник событий (BookingService) мог публиковать
/// те же данные, не дублируя DTO.
/// </summary>
/// <param name="Id">Идентификатор уведомления.</param>
/// <param name="Kind">Тип события, например <c>test</c> или <c>booking.status-changed</c>.</param>
/// <param name="Title">Короткий заголовок для ленты уведомлений.</param>
/// <param name="Text">Текст уведомления.</param>
/// <param name="BookingId">Бронь, к которой относится событие, если она есть.</param>
/// <param name="CreatedAt">Момент формирования уведомления (UTC).</param>
public sealed record NotificationMessage(
    Guid Id,
    string Kind,
    string Title,
    string Text,
    Guid? BookingId,
    DateTimeOffset CreatedAt);
