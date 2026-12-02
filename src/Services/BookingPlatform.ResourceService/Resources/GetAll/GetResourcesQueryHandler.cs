using BookingPlatform.ResourceService.Application.Interfaces;
using BookingPlatform.ResourceService.Application.Resources.GetById;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.GetAll;

public sealed class GetResourcesQueryHandler : IRequestHandler<GetResourcesQuery, IReadOnlyCollection<ResourceResponse>>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<GetResourcesQueryHandler> _logger;

    public GetResourcesQueryHandler(
        IResourceRepository resourceRepository,
        ILogger<GetResourcesQueryHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<IReadOnlyCollection<ResourceResponse>> Handle(GetResourcesQuery request, CancellationToken cancellationToken)
    {
        var resources = await _resourceRepository.GetAllAsync(cancellationToken);

        _logger.LogDebug("Каталог ресурсов прочитан из MongoDB: {Count} записей", resources.Count);

        return resources.Select(r => r.ToResponse()).ToList().AsReadOnly();
    }
}
