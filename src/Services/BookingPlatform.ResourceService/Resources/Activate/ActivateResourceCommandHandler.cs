using BookingPlatform.ResourceService.Application.Interfaces;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.Activate;

public sealed class ActivateResourceCommandHandler : IRequestHandler<ActivateResourceCommand, bool>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<ActivateResourceCommandHandler> _logger;

    public ActivateResourceCommandHandler(
        IResourceRepository resourceRepository,
        ILogger<ActivateResourceCommandHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<bool> Handle(ActivateResourceCommand request, CancellationToken cancellationToken)
    {
        var resource = await _resourceRepository.GetByIdAsync(request.ResourceId, cancellationToken);

        if (resource is null)
        {
            _logger.LogWarning("Активация ресурса {ResourceId}: ресурс не найден", request.ResourceId);
            return false;
        }

        resource.Activate();

        await _resourceRepository.UpdateAsync(resource, cancellationToken);

        _logger.LogInformation("Ресурс {ResourceId} активирован", resource.Id);

        return true;
    }
}
