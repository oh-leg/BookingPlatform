using BookingPlatform.ResourceService.Application.Interfaces;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.GetById;

public sealed class GetResourceByIdQueryHandler : IRequestHandler<GetResourceByIdQuery, ResourceResponse?>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<GetResourceByIdQueryHandler> _logger;

    public GetResourceByIdQueryHandler(
        IResourceRepository resourceRepository,
        ILogger<GetResourceByIdQueryHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<ResourceResponse?> Handle(GetResourceByIdQuery request, CancellationToken cancellationToken)
    {
        var resource = await _resourceRepository.GetByIdAsync(request.Id, cancellationToken);

        if (resource is null)
        {
            _logger.LogDebug("Ресурс {ResourceId} не найден", request.Id);
            return null;
        }

        _logger.LogDebug("Ресурс {ResourceId} прочитан из MongoDB", request.Id);

        return resource.ToResponse();
    }
}
