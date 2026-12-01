using BookingPlatform.NotificationService.Infrastructure.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace BookingPlatform.NotificationService.Hubs;

/// <summary>
/// Единственный хаб уведомлений.
///
/// Путь <see cref="Route"/> жёстко согласован с маршрутом YARP
/// (signalr-route в appsettings.json шлюза) и с httproute в deploy/k8s:
/// менять его можно только вместе с ними.
///
/// Адресация — группы: <c>user:{sub}</c> для личных уведомлений и <c>admins</c>
/// для событий, которые видит только администратор.
/// </summary>
[Authorize]
public sealed class NotificationHub : Hub<INotificationClient>
{
    /// <summary>Путь хаба в NotificationService (без префикса /api: шлюз его не срезает).</summary>
    public const string Route = "/notificationHub";

    /// <summary>Группа администраторов (роль booking-admin из deploy/realm.json).</summary>
    public const string AdminsGroup = "admins";

    /// <summary>Роль администратора бронирований.</summary>
    public const string AdminRole = "booking-admin";

    private readonly ILogger<NotificationHub> _logger;

    public NotificationHub(ILogger<NotificationHub> logger)
    {
        _logger = logger;
    }

    /// <summary>Имя личной группы пользователя.</summary>
    public static string UserGroup(string userId) => $"user:{userId}";

    public override async Task OnConnectedAsync()
    {
        // [Authorize] гарантирует аутентификацию, но sub в токене может отсутствовать:
        // без него некуда адресовать уведомления, поэтому соединение закрываем.
        var userId = Context.User?.GetUserId();

        if (string.IsNullOrEmpty(userId))
        {
            _logger.LogWarning("Соединение {ConnectionId} без идентификатора пользователя: закрываю.", Context.ConnectionId);
            Context.Abort();
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, UserGroup(userId));

        if (Context.User?.IsInRole(AdminRole) == true)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, AdminsGroup);
        }

        _logger.LogInformation("Клиент {ConnectionId} подключён к хабу (пользователь {UserId}).", Context.ConnectionId, userId);

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        // Из групп SignalR исключает сам при отключении — здесь только диагностика.
        _logger.LogInformation(
            "Клиент {ConnectionId} отключён от хаба: {Reason}.",
            Context.ConnectionId,
            exception?.Message ?? "соединение закрыто клиентом");

        await base.OnDisconnectedAsync(exception);
    }
}
