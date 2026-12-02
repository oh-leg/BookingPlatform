using BookingPlatform.ResourceService.Application.Interfaces;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.Deactivate;

public sealed class DeactivateResourceCommandHandler : IRequestHandler<DeactivateResourceCommand, bool>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<DeactivateResourceCommandHandler> _logger;

    public DeactivateResourceCommandHandler(
        IResourceRepository resourceRepository,
        ILogger<DeactivateResourceCommandHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<bool> Handle(DeactivateResourceCommand request, CancellationToken cancellationToken)
    {
        var resource = await _resourceRepository.GetByIdAsync(request.ResourceId, cancellationToken);

        if (resource is null)
        {
            _logger.LogWarning("Деактивация ресурса {ResourceId}: ресурс не найден", request.ResourceId);
            return false;
        }

        resource.Deactivate();

        await _resourceRepository.UpdateAsync(resource, cancellationToken);

        _logger.LogInformation("Ресурс {ResourceId} деактивирован", resource.Id);

        return true;
    }
}
