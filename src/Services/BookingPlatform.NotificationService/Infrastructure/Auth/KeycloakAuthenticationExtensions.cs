using BookingPlatform.NotificationService.Hubs;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace BookingPlatform.NotificationService.Infrastructure.Auth;

/// <summary>
/// JWT-аутентификация Keycloak — тот же контракт, что у Gateway и BookingService:
/// audience "booking-api", issuer — публичный адрес Keycloak.
/// </summary>
public static class KeycloakAuthenticationExtensions
{
    /// <summary>
    /// Подключает проверку токенов Keycloak и разрешает хабу получать токен из query-строки.
    /// </summary>
    public static IServiceCollection AddKeycloakAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        // KEYCLOAK_HOSTNAME — внутренний адрес Keycloak (host[:port]),
        // KEYCLOAK_ISSUER — публичный issuer токенов (см. KC_HOSTNAME у Keycloak); по умолчанию равен внутреннему,
        // KEYCLOAK_JWKS — внутренний jwks-эндпоинт: публичный issuer изнутри сети может быть недоступен.
        var keycloakHost = configuration["KEYCLOAK_HOSTNAME"] ?? "localhost:8081";
        var internalAuthority = $"http://{keycloakHost}/realms/booking-platform";
        var publicIssuer = configuration["KEYCLOAK_ISSUER"] ?? internalAuthority;

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.Audience = "booking-api";
                options.RequireHttpsMetadata = false;
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = publicIssuer,
                    NameClaimType = "preferred_username"
                };

                var internalJwks = configuration["KEYCLOAK_JWKS"];
                if (!string.IsNullOrEmpty(internalJwks))
                {
                    // Ключи берём с внутреннего jwks Keycloak, кэшируя их до смены kid.
                    var jwksHttp = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
                    IReadOnlyCollection<SecurityKey>? signingKeys = null;
                    options.TokenValidationParameters.IssuerSigningKeyResolver = (_, _, kid, _) =>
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

                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        // Браузер не может отправить Authorization на WebSocket-handshake, поэтому
                        // SignalR кладёт токен в query (?access_token=...). Читаем его только для хаба,
                        // чтобы не расширять поверхность аутентификации на остальные эндпоинты.
                        var accessToken = context.Request.Query["access_token"];

                        if (!string.IsNullOrEmpty(accessToken) &&
                            context.HttpContext.Request.Path.StartsWithSegments(NotificationHub.Route))
                        {
                            context.Token = accessToken;
                        }

                        return Task.CompletedTask;
                    },
                    OnAuthenticationFailed = context =>
                    {
                        // Без этого события клиент получает 401/обрыв WebSocket без причины в логах.
                        context.HttpContext.RequestServices
                            .GetRequiredService<ILoggerFactory>()
                            .CreateLogger("BookingPlatform.NotificationService.Authentication")
                            .LogWarning(
                                context.Exception,
                                "Не удалось проверить JWT для {Method} {Path}",
                                context.Request.Method,
                                context.Request.Path);

                        return Task.CompletedTask;
                    }
                };
            });

        // Keycloak держит роли в realm_access.roles — превращаем их в claim-ы ролей,
        // иначе IsInRole("booking-admin") в хабе всегда возвращает false.
        services.AddTransient<IClaimsTransformation, KeycloakRolesClaimsTransformation>();

        return services;
    }
}
