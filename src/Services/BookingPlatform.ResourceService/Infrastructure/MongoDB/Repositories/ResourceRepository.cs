using BookingPlatform.ResourceService.Application.Interfaces;
using BookingPlatform.ResourceService.Domain.Entities;
using MongoDB.Driver;

namespace BookingPlatform.ResourceService.Infrastructure.MongoDB.Repositories;

public sealed class ResourceRepository : IResourceRepository
{
    private const string CollectionName = "resources";

    private readonly IMongoCollection<Resource> _resources;
    private readonly ILogger<ResourceRepository> _logger;

    public ResourceRepository(MongoDbContext context, ILogger<ResourceRepository> logger)
    {
        _resources = context.GetCollection<Resource>(CollectionName);
        _logger = logger;
    }

    public async Task<Resource?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        try
        {
            var resource = await _resources
                .Find(x => x.Id == id)
                .FirstOrDefaultAsync(cancellationToken);

            _logger.LogDebug(
                "Чтение ресурса {ResourceId} из {Collection}: {Result}",
                id,
                CollectionName,
                resource is null ? "не найден" : "найден");

            return resource;
        }
        //System.TimeoutException бросает TimeOutException. Считаю что MongoDB не доступно
        catch (Exception ex) when (ex is MongoException or TimeoutException)
        {
            _logger.LogError(ex, "MongoDB недоступна при чтении ресурса {ResourceId}", id);
            throw new DatabaseUnavailableException(ex);
        }
    }

    public async Task<IReadOnlyCollection<Resource>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            var resources = await _resources
                .Find(FilterDefinition<Resource>.Empty)
                .ToListAsync(cancellationToken);

            _logger.LogDebug("Чтение каталога из {Collection}: {Count} ресурсов", CollectionName, resources.Count);

            return resources;
        }
        catch (Exception ex) when (ex is MongoException or TimeoutException)
        {
            _logger.LogError(ex, "MongoDB недоступна при чтении каталога ресурсов");
            throw new DatabaseUnavailableException(ex);
        }
    }

    public async Task AddAsync(Resource resource, CancellationToken cancellationToken = default)
    {
        if (resource is null)
            throw new ArgumentNullException(nameof(resource));

        try
        {
            await _resources.InsertOneAsync(
                resource,
                cancellationToken: cancellationToken);

            _logger.LogDebug("Ресурс {ResourceId} вставлен в {Collection}", resource.Id, CollectionName);
        }
        catch (Exception ex) when (ex is MongoException or TimeoutException)
        {
            _logger.LogError(ex, "MongoDB недоступна при вставке ресурса {ResourceId}", resource.Id);
            throw new DatabaseUnavailableException(ex);
        }
    }

    public async Task UpdateAsync(Resource resource, CancellationToken cancellationToken = default)
    {
        if (resource is null)
            throw new ArgumentNullException(nameof(resource));

        try
        {
            var result = await _resources.ReplaceOneAsync(
                x => x.Id == resource.Id,
                resource,
                cancellationToken: cancellationToken);

            if (result.MatchedCount == 0)
            {
                _logger.LogWarning(
                    "Обновление ресурса {ResourceId}: документ не найден в {Collection}",
                    resource.Id,
                    CollectionName);
            }
            else
            {
                _logger.LogDebug(
                    "Ресурс {ResourceId} обновлён в {Collection} (изменено {ModifiedCount})",
                    resource.Id,
                    CollectionName,
                    result.ModifiedCount);
            }
        }
        catch (Exception ex) when (ex is MongoException or TimeoutException)
        {
            _logger.LogError(ex, "MongoDB недоступна при обновлении ресурса {ResourceId}", resource.Id);
            throw new DatabaseUnavailableException(ex);
        }
    }
}
