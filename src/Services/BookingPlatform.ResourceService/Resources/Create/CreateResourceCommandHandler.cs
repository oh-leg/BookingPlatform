using BookingPlatform.ResourceService.Application.Interfaces;
using BookingPlatform.ResourceService.Domain.Entities;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.Create;

public sealed class CreateResourceCommandHandler : IRequestHandler<CreateResourceCommand, Guid>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<CreateResourceCommandHandler> _logger;

    public CreateResourceCommandHandler(
        IResourceRepository resourceRepository,
        ILogger<CreateResourceCommandHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<Guid> Handle(CreateResourceCommand request, CancellationToken cancellationToken)
    {
        var resourceType = new ResourceType(Guid.NewGuid(), request.ResourceTypeName, request.ResourceTypeDescription);

        var resource = new Resource(Guid.NewGuid(), resourceType, request.Name, request.Description, request.Location, request.Capacity, request.Metadata);

        await _resourceRepository.AddAsync(resource, cancellationToken);

        _logger.LogInformation(
            "Ресурс {ResourceId} создан: {ResourceName}, тип {ResourceTypeName}, активен {IsActive}",
            resource.Id,
            resource.Name,
            resourceType.Name,
            resource.IsActive);

        return resource.Id;
    }
}
