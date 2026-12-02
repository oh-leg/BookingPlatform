using BookingPlatform.Shared.Logging;
using Scalar.AspNetCore;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Логирование: консоль + Seq. Уровни — в секции Serilog, адрес Seq — в секции Seq.
builder.Host.UseSerilog((context, configuration) =>
    configuration.ConfigureBookingPlatformLogging(context.Configuration, "BookingPlatform.FileService"));

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var app = builder.Build();

// Одно структурированное событие на запрос (метод, путь, код, длительность) — в консоль и Seq.
app.UseSerilogRequestLogging();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference(options =>
    {
        options
            .WithTitle("FileService API")
            .WithTheme(ScalarTheme.Purple)
            .WithDefaultHttpClient(ScalarTarget.CSharp, ScalarClient.HttpClient);
    });
}

app.UseHttpsRedirection();

var summaries = new[]
{
    "Freezing", "Bracing", "Chilly", "Cool", "Mild", "Warm", "Balmy", "Hot", "Sweltering", "Scorching"
};

app.MapGet("/weatherforecast", (ILoggerFactory loggerFactory) =>
{
    var forecast = Enumerable.Range(1, 5).Select(index =>
        new WeatherForecast
        (
            DateOnly.FromDateTime(DateTime.Now.AddDays(index)),
            Random.Shared.Next(-20, 55),
            summaries[Random.Shared.Next(summaries.Length)]
        ))
        .ToArray();

    loggerFactory
        .CreateLogger("BookingPlatform.FileService.WeatherForecast")
        .LogInformation("Сформирован прогноз из {ForecastCount} дней", forecast.Length);

    return forecast;
})
.WithName("GetWeatherForecast");

app.Logger.LogInformation(
    "FileService стартовал, Seq {SeqState}",
    string.IsNullOrWhiteSpace(app.Configuration["Seq:ServerUrl"]) ? "отключён" : "включён");

app.Run();

internal record WeatherForecast(DateOnly Date, int TemperatureC, string? Summary)
{
    public int TemperatureF => 32 + (int)(TemperatureC / 0.5556);
}
