using BookingPlatform.ResourceService.Application.Interfaces;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.Update;

public sealed class UpdateResourceCommandHandler : IRequestHandler<UpdateResourceCommand, bool>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<UpdateResourceCommandHandler> _logger;

    public UpdateResourceCommandHandler(
        IResourceRepository resourceRepository,
        ILogger<UpdateResourceCommandHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<bool> Handle(UpdateResourceCommand request, CancellationToken cancellationToken)
    {
        var resource = await _resourceRepository.GetByIdAsync(request.ResourceId, cancellationToken);

        if (resource is null)
        {
            _logger.LogWarning("Обновление ресурса {ResourceId}: ресурс не найден", request.ResourceId);
            return false;
        }

        resource.Rename(request.Name);
        resource.UpdateDescription(request.Description);
        resource.UpdateLocation(request.Location);
        resource.UpdateCapacity(request.Capacity);
        resource.UpdateMetadata(request.Metadata);

        await _resourceRepository.UpdateAsync(resource, cancellationToken);

        _logger.LogInformation("Ресурс {ResourceId} обновлён: {ResourceName}", resource.Id, resource.Name);

        return true;
    }
}
