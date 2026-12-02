using Microsoft.Extensions.Configuration;
using Serilog;

namespace BookingPlatform.Shared.Logging;

/// <summary>
/// Единая настройка Serilog для всех сервисов платформы (шлюз и микросервисы).
///
/// Подключается одной строкой в Program.cs:
/// <code>
/// builder.Host.UseSerilog((context, configuration) =>
///     configuration.ConfigureBookingPlatformLogging(context.Configuration, "BookingPlatform.BookingService"));
/// </code>
///
/// Источники событий:
/// <list type="bullet">
/// <item>консоль — формат для <c>docker logs</c> и Kubernetes;</item>
/// <item>Seq — структурированные события с запросом/ответом, если задан <c>Seq:ServerUrl</c>.</item>
/// </list>
/// Уровни логирования читаются из секции <c>Serilog:MinimumLevel</c> (включая Override по категориям),
/// поэтому поведение настраивается без пересборки. В каждое событие добавляются свойства
/// <c>Application</c> (имя сервиса) и <c>SourceContext</c> (категория), а <c>FromLogContext</c>
/// позволяет обогащать события контекстом (например, идентификатором пользователя).
/// </summary>
public static class SerilogConfigurationExtensions
{
    private const string OutputTemplate =
        "[{Timestamp:HH:mm:ss} {Level:u3}] {Application} {SourceContext}: {Message:lj}{NewLine}{Exception}";

    /// <summary>
    /// Добавляет общие для платформы sinks (консоль и Seq) и обогащение событий.
    /// </summary>
    /// <param name="loggerConfiguration">Конфигурация Serilog из <c>UseSerilog</c>.</param>
    /// <param name="configuration">Конфигурация приложения (appsettings + переменные окружения).</param>
    /// <param name="applicationName">Имя сервиса, попадает в Seq как свойство <c>Application</c>.</param>
    public static LoggerConfiguration ConfigureBookingPlatformLogging(
        this LoggerConfiguration loggerConfiguration,
        IConfiguration configuration,
        string applicationName)
    {
        ArgumentNullException.ThrowIfNull(loggerConfiguration);
        ArgumentNullException.ThrowIfNull(configuration);
        ArgumentException.ThrowIfNullOrWhiteSpace(applicationName);

        loggerConfiguration
            .ReadFrom.Configuration(configuration)
            .Enrich.FromLogContext()
            .Enrich.WithProperty("Application", applicationName)
            .WriteTo.Console(outputTemplate: OutputTemplate);

        var seq = SeqOptions.FromConfiguration(configuration);

        if (!string.IsNullOrWhiteSpace(seq.ServerUrl))
        {
            loggerConfiguration.WriteTo.Seq(
                seq.ServerUrl,
                apiKey: string.IsNullOrWhiteSpace(seq.ApiKey) ? null : seq.ApiKey,
                restrictedToMinimumLevel: seq.MinimumLevel);
        }

        return loggerConfiguration;
    }
}
