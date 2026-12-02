using BookingPlatform.ResourceService.Application.Interfaces;
using BookingPlatform.ResourceService.Domain.Entities;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.AddScheduleOverride;

public sealed class AddScheduleOverrideCommandHandler : IRequestHandler<AddScheduleOverrideCommand, Guid?>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<AddScheduleOverrideCommandHandler> _logger;

    public AddScheduleOverrideCommandHandler(
        IResourceRepository resourceRepository,
        ILogger<AddScheduleOverrideCommandHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<Guid?> Handle(AddScheduleOverrideCommand request, CancellationToken cancellationToken)
    {
        var resource = await _resourceRepository.GetByIdAsync(request.ResourceId, cancellationToken);

        if (resource is null)
        {
            _logger.LogWarning("Добавление исключения расписания: ресурс {ResourceId} не найден", request.ResourceId);
            return null;
        }

        var scheduleOverride = new ResourceScheduleOverride(Guid.NewGuid(), resource.Id, request.StartAt, request.EndAt, request.Type, request.Reason);

        resource.AddScheduleOverride(scheduleOverride);

        await _resourceRepository.UpdateAsync(resource, cancellationToken);

        _logger.LogInformation(
            "Исключение расписания {OverrideId} добавлено ресурсу {ResourceId}: {Type}, {StartAt:o}–{EndAt:o}, причина: {Reason}",
            scheduleOverride.Id,
            resource.Id,
            scheduleOverride.Type,
            scheduleOverride.StartAt,
            scheduleOverride.EndAt,
            string.IsNullOrWhiteSpace(scheduleOverride.Reason) ? "не указана" : scheduleOverride.Reason);

        return scheduleOverride.Id;
    }
}
