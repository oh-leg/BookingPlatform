using System.Security.Claims;
using System.Text.Json;
using BookingPlatform.NotificationService.Hubs;
using BookingPlatform.NotificationService.Infrastructure.Auth;
using BookingPlatform.Shared.Logging;
using BookingPlatform.Shared.Notifications;
using Microsoft.AspNetCore.SignalR;
using Scalar.AspNetCore;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Логирование: консоль + Seq. Уровни — в секции Serilog, адрес Seq — в секции Seq.
builder.Host.UseSerilog((context, configuration) =>
    configuration.ConfigureBookingPlatformLogging(context.Configuration, "BookingPlatform.NotificationService"));

builder.Services.AddOpenApi();

// SignalR: хаб для доставки уведомлений в браузер.
builder.Services.AddSignalR()
    .AddJsonProtocol(options =>
    {
        // Явно фиксируем camelCase: TypeScript-клиент читает поля как createdAt/bookingId,
        // а не полагается на неявные настройки протокола.
        options.PayloadSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    });

builder.Services.AddKeycloakAuthentication(builder.Configuration);

builder.Services.AddHealthChecks();
builder.Services.AddSingleton(TimeProvider.System);

var app = builder.Build();

// Одно структурированное событие на запрос (метод, путь, код, длительность) — в консоль и Seq.
app.UseSerilogRequestLogging();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference(options =>
    {
        options
            .WithTitle("NotificationService API")
            .WithTheme(ScalarTheme.Purple)
            .WithDefaultHttpClient(ScalarTarget.CSharp, ScalarClient.HttpClient);
    });
}

// HTTPS терминируется на ingress/YARP: редирект здесь ломал бы WebSocket-handshake.
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");

// Путь хаба согласован с signalr-route шлюза и httproute в deploy/k8s.
app.MapHub<NotificationHub>(NotificationHub.Route);

// Диагностический эндпоинт: отправляет уведомление самому вызывающему.
// Через шлюз доступен как POST /api/notifications/test (префикс /api/notifications срезается YARP).
app.MapPost("/test", async (
        ClaimsPrincipal user,
        IHubContext<NotificationHub, INotificationClient> hub,
        TimeProvider timeProvider,
        ILoggerFactory loggerFactory) =>
    {
        var logger = loggerFactory.CreateLogger("BookingPlatform.NotificationService.TestNotification");
        var userId = user.GetUserId();

        if (string.IsNullOrEmpty(userId))
        {
            logger.LogWarning("Тестовое уведомление отклонено: в токене нет идентификатора пользователя");
            return Results.Unauthorized();
        }

        var message = new NotificationMessage(
            Guid.NewGuid(),
            "test",
            "Проверка уведомлений",
            "Сигнал доставлен через SignalR-хаб NotificationService.",
            null,
            timeProvider.GetUtcNow());

        await hub.Clients.Group(NotificationHub.UserGroup(userId)).ReceiveNotification(message);

        logger.LogInformation(
            "Тестовое уведомление {NotificationId} отправлено пользователю {UserId} в группу {Group}",
            message.Id,
            userId,
            NotificationHub.UserGroup(userId));

        return Results.Ok(message);
    })
    .RequireAuthorization()
    .WithName("SendTestNotification")
    .WithSummary("Отправляет тестовое уведомление текущему пользователю по SignalR.");

app.Logger.LogInformation(
    "NotificationService стартовал: хаб {HubRoute}, Seq {SeqState}",
    NotificationHub.Route,
    string.IsNullOrWhiteSpace(app.Configuration["Seq:ServerUrl"]) ? "отключён" : "включён");

app.Run();
