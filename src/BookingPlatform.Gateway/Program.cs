using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpLogging;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHealthChecks();

// Временно
// KEYCLOAK_HOSTNAME — внутренний адрес Keycloak (для metadata из кластера).
// KEYCLOAK_ISSUER — публичный issuer токенов (см. KC_HOSTNAME у Keycloak); по умолчанию равен внутреннему.
// KEYCLOAK_JWKS — внутренний jwks-эндпоинт Keycloak. Если задан, ключи подписи загружаются напрямую с него,
//   а issuer токенов валидируется как публичный (http://localhost:8081/auth/...), недоступный изнутри кластера.
var keycloakHost = builder.Configuration["KEYCLOAK_HOSTNAME"] ?? "localhost:8081";
var internalAuthority = $"http://{keycloakHost}/realms/booking-platform";
var publicIssuer = builder.Configuration["KEYCLOAK_ISSUER"] ?? internalAuthority;

// Путь хаба NotificationService (signalr-route ниже). Вынесен в константу,
// чтобы правило чтения токена из query-строки не разъезжалось с маршрутизацией.
const string notificationHubPath = "/notificationHub";

// Политика для публичного чтения каталога: маршрут resource-read-route в appsettings.json
// разрешает только GET, поэтому запись ресурсов по-прежнему требует токена.
const string CatalogReadPolicy = "catalog-read";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Audience = "booking-api";
        options.RequireHttpsMetadata = false;

        var tokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = publicIssuer
        };

        var internalJwks = builder.Configuration["KEYCLOAK_JWKS"];
        if (!string.IsNullOrEmpty(internalJwks))
        {
            // Шлюз в кластере не может ходить на публичный issuer (localhost:8080), поэтому
            // ключи берём с внутреннего jwks Keycloak, кэшируя их до смены kid.
            var jwksHttp = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
            IReadOnlyCollection<SecurityKey>? signingKeys = null;
            tokenValidationParameters.IssuerSigningKeyResolver = (_, _, kid, _) =>
            {
                var keys = Volatile.Read(ref signingKeys);
                if (keys == null || (kid != null && keys.All(k => k.KeyId != kid)))
                {
                    var jwksJson = jwksHttp.GetStringAsync(internalJwks).GetAwaiter().GetResult();
                    keys = new JsonWebKeySet(jwksJson).GetSigningKeys().ToList();
                    Volatile.Write(ref signingKeys, keys);
                }
                return keys;
            };
        }
        else
        {
            options.Authority = internalAuthority;
        }

        options.TokenValidationParameters = tokenValidationParameters;

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                // Браузер не может отправить Authorization на WebSocket-handshake,
                // поэтому SignalR передаёт токен в query (?access_token=...).
                // Принимаем его только для хаба уведомлений, а не для всего API.
                var accessToken = context.Request.Query["access_token"];

                if (!string.IsNullOrEmpty(accessToken) &&
                    context.HttpContext.Request.Path.StartsWithSegments(notificationHubPath))
                {
                    context.Token = accessToken;
                }

                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddHttpClient();

builder.Services.AddHttpLogging(options =>
{
    options.LoggingFields = HttpLoggingFields.All;
});

builder.Services.AddAuthorization(options =>
{
    // Витрина каталога: чтение ресурсов доступно гостю (маршрут resource-read-route
    // в appsettings.json ограничен методом GET). Все остальные маршруты остаются
    // под политикой default, которая требует аутентификации.
    options.AddPolicy(CatalogReadPolicy, policy => policy.RequireAssertion(_ => true));
});

builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var app = builder.Build();

app.UseHttpLogging();

app.MapHealthChecks("/health");

app.UseAuthentication();
app.UseAuthorization();

// Авторизация выполняется по маршрутам YARP (AuthorizationPolicy в appsettings.json):
// resource-read-route — анонимно (только GET), остальные — под политикой default.
// Общий RequireAuthorization() здесь не годится: он закрыл бы и публичный каталог.
app.MapReverseProxy();

app.Run();
