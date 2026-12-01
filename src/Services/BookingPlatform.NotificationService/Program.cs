using System.Security.Claims;
using System.Text.Json;
using BookingPlatform.NotificationService.Hubs;
using BookingPlatform.NotificationService.Infrastructure.Auth;
using BookingPlatform.Shared.Notifications;
using Microsoft.AspNetCore.SignalR;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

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
        TimeProvider timeProvider) =>
    {
        var userId = user.GetUserId();

        if (string.IsNullOrEmpty(userId))
            return Results.Unauthorized();

        var message = new NotificationMessage(
            Guid.NewGuid(),
            "test",
            "Проверка уведомлений",
            "Сигнал доставлен через SignalR-хаб NotificationService.",
            null,
            timeProvider.GetUtcNow());

        await hub.Clients.Group(NotificationHub.UserGroup(userId)).ReceiveNotification(message);

        return Results.Ok(message);
    })
    .RequireAuthorization()
    .WithName("SendTestNotification")
    .WithSummary("Отправляет тестовое уведомление текущему пользователю по SignalR.");

app.Run();
