using System.Security.Claims;

namespace BookingPlatform.NotificationService.Infrastructure.Auth;

internal static class ClaimsPrincipalExtensions
{
    /// <summary>
    /// Claim-ы, из которых берётся идентификатор пользователя, в порядке приоритета.
    /// MapInboundClaims отключён, поэтому claims приходят под исходными именами Keycloak.
    /// </summary>
    private static readonly string[] UserIdClaimTypes =
    [
        "sub",
        "preferred_username",
        ClaimTypes.NameIdentifier
    ];

    /// <summary>
    /// Идентификатор пользователя из токена Keycloak.
    ///
    /// Keycloak не всегда отдаёт "sub" (в этом развёртывании его нет вовсе), поэтому
    /// следующим берём "preferred_username" — он уникален в пределах realm и стабилен
    /// между сессиями, в отличие от "sid", который привязан к конкретному входу.
    /// </summary>
    public static string? GetUserId(this ClaimsPrincipal principal)
    {
        foreach (var claimType in UserIdClaimTypes)
        {
            var value = principal.FindFirst(claimType)?.Value;

            if (!string.IsNullOrEmpty(value))
                return value;
        }

        return null;
    }
}
