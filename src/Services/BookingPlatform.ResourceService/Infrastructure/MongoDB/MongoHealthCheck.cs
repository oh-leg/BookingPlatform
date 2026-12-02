using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace BookingPlatform.ResourceService.Infrastructure.MongoDB;

public sealed class MongoHealthCheck(MongoDbContext context, ILogger<MongoHealthCheck> logger) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext healthCheckContext,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await context.PingAsync(cancellationToken);
            logger.LogDebug("Health check MongoDB: соединение в норме");
            return HealthCheckResult.Healthy();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Health check MongoDB: база недоступна");
            return HealthCheckResult.Unhealthy(exception: ex);
        }
    }
}
