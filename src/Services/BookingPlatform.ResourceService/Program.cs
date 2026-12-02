using BookingPlatform.ResourceService.API.ExceptionHandling;
using BookingPlatform.ResourceService.Application.Interfaces;
using BookingPlatform.ResourceService.Application.Resources.Create;
using BookingPlatform.ResourceService.Infrastructure.MongoDB;
using BookingPlatform.ResourceService.Infrastructure.MongoDB.Mappings;
using BookingPlatform.ResourceService.Infrastructure.MongoDB.Repositories;
using BookingPlatform.Shared.Logging;

using Scalar.AspNetCore;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Логирование: консоль + Seq. Уровни — в секции Serilog, адрес Seq — в секции Seq.
builder.Host.UseSerilog((context, configuration) =>
    configuration.ConfigureBookingPlatformLogging(context.Configuration, "BookingPlatform.ResourceService"));

//Регистрация MongoDB
builder.Services.Configure<MongoDbOptions>(builder.Configuration.GetSection(MongoDbOptions.SectionName));

//Регистрацияя MediatoR
builder.Services.AddMediatR(config =>
    config.RegisterServicesFromAssemblyContaining<CreateResourceCommand>());

//регистрируем правила сериализации полей Domain->MongoDB
ResourceMongoMapping.Register();

//клиент MongoDB рассчитан на долгоживущую работу
builder.Services.AddSingleton<MongoDbContext>();

//Регистрация Resource
builder.Services.AddSingleton<IResourceRepository, ResourceRepository>();

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddOpenApi();
 builder.Services.AddControllers();
 builder.Services.AddHealthChecks().AddCheck<MongoHealthCheck>("mongodb");
var app = builder.Build();

// Одно структурированное событие на запрос (метод, путь, код, длительность) — в консоль и Seq.
app.UseSerilogRequestLogging();

app.UseExceptionHandler();

app.MapHealthChecks("/health");
app.MapControllers();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    //вместо swagger буду использовать scalar
    app.MapScalarApiReference(options =>
    {
        options
            .WithTitle("ResourceService API")
            .WithTheme(ScalarTheme.Kepler)
            .WithDefaultHttpClient(ScalarTarget.CSharp, ScalarClient.Http);
    });
}

app.UseHttpsRedirection();

// Диагностический эндпоинт для SPA. Путь совпадает с префиксом контроллеров:
// YARP проксирует запрос без срезания префикса, поэтому SPA видит его как
// GET /api/resources/test-data (маршрут resource-read-route, доступен анонимно).
app.MapGet("/api/resources/test-data", (ILoggerFactory loggerFactory) =>
    {
        loggerFactory
            .CreateLogger("BookingPlatform.ResourceService.TestData")
            .LogDebug("Отдан диагностический набор ресурсов (test-data)");

        return Results.Ok(new[]
        {
            new TestResource(1, "Переговорная «Альфа»", "room", true),
            new TestResource(2, "Проектор EPSON EB-X41", "equipment", true),
            new TestResource(3, "Иван Петров — DevOps-инженер", "specialist", false),
            new TestResource(4, "Переговорная «Бета»", "room", true)
        });
    })
    .WithName("GetTestData");

app.Logger.LogInformation(
    "ResourceService стартовал: MongoDB {Database}, Seq {SeqState}",
    builder.Configuration[$"{MongoDbOptions.SectionName}:DatabaseName"] ?? "не настроена",
    string.IsNullOrWhiteSpace(app.Configuration["Seq:ServerUrl"]) ? "отключён" : "включён");

app.Run();

record TestResource(int Id, string Name, string Type, bool Available);
