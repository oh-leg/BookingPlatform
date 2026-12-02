using Microsoft.Extensions.Configuration;
using Serilog.Events;

namespace BookingPlatform.Shared.Logging;

/// <summary>
/// Настройки отправки логов в Seq (секция "Seq" в appsettings.json).
///
/// Пример:
/// <code>
/// "Seq": {
///   "ServerUrl": "http://localhost:5341",
///   "ApiKey": "",
///   "MinimumLevel": "Information"
/// }
/// </code>
///
/// Пустой <see cref="ServerUrl"/> полностью отключает Seq — сервис пишет только в консоль.
/// В Docker/Kubernetes адрес переопределяется переменной окружения <c>Seq__ServerUrl</c>.
/// </summary>
public sealed class SeqOptions
{
    /// <summary>Имя секции конфигурации.</summary>
    public const string SectionName = "Seq";

    /// <summary>Адрес ingestion-эндпоинта Seq, например <c>http://seq:5341</c>. Пусто — Seq отключён.</summary>
    public string? ServerUrl { get; init; }

    /// <summary>API-ключ Seq (нужен, если на сервере включена аутентификация по ключам).</summary>
    public string? ApiKey { get; init; }

    /// <summary>Минимальный уровень событий, которые уходят в Seq.</summary>
    public LogEventLevel MinimumLevel { get; init; } = LogEventLevel.Information;

    /// <summary>Читает секцию <c>Seq</c> без привязки модели (не требует Configuration.Binder).</summary>
    public static SeqOptions FromConfiguration(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var section = configuration.GetSection(SectionName);
        var minimumLevelText = section["MinimumLevel"];

        return new SeqOptions
        {
            ServerUrl = section["ServerUrl"]?.Trim(),
            ApiKey = section["ApiKey"]?.Trim(),
            MinimumLevel = Enum.TryParse<LogEventLevel>(minimumLevelText, ignoreCase: true, out var minimumLevel)
                ? minimumLevel
                : LogEventLevel.Information
        };
    }
}
