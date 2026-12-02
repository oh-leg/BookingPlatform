using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;

namespace BookingPlatform.NotificationService.Infrastructure.Auth;

/// <summary>
/// Keycloak присылает роли внутри claim "realm_access" (JSON), а
/// <see cref="ClaimsPrincipal.IsInRole"/> и [Authorize(Roles = ...)] ищут отдельные claim-ы роли.
/// Добавляем их при каждом обращении к principal.
/// </summary>
public sealed class KeycloakRolesClaimsTransformation : IClaimsTransformation
{
    private const string RealmAccessClaim = "realm_access";

    private readonly ILogger<KeycloakRolesClaimsTransformation> _logger;

    public KeycloakRolesClaimsTransformation(ILogger<KeycloakRolesClaimsTransformation> logger)
    {
        _logger = logger;
    }

    public Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        if (principal.Identity is not ClaimsIdentity { IsAuthenticated: true } identity)
            return Task.FromResult(principal);

        var realmAccess = identity.FindFirst(RealmAccessClaim)?.Value;

        if (string.IsNullOrWhiteSpace(realmAccess))
            return Task.FromResult(principal);

        foreach (var role in ParseRoles(realmAccess))
        {
            if (!identity.HasClaim(identity.RoleClaimType, role))
            {
                identity.AddClaim(new Claim(identity.RoleClaimType, role));
                _logger.LogDebug("Пользователю {User} добавлена роль {Role} из realm_access", identity.Name, role);
            }
        }

        return Task.FromResult(principal);
    }

    private static IEnumerable<string> ParseRoles(string realmAccessJson)
    {
        try
        {
            using var document = JsonDocument.Parse(realmAccessJson);

            if (!document.RootElement.TryGetProperty("roles", out var roles) || roles.ValueKind != JsonValueKind.Array)
                return [];

            return roles.EnumerateArray()
                .Where(x => x.ValueKind == JsonValueKind.String)
                .Select(x => x.GetString()!)
                .ToList();
        }
        catch (JsonException)
        {
            return [];
        }
    }
}
