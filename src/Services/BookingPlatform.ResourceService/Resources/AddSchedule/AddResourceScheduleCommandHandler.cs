using BookingPlatform.ResourceService.Application.Interfaces;
using BookingPlatform.ResourceService.Domain.Entities;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.AddSchedule;

public sealed class AddResourceScheduleCommandHandler : IRequestHandler<AddResourceScheduleCommand, Guid?>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<AddResourceScheduleCommandHandler> _logger;

    public AddResourceScheduleCommandHandler(
        IResourceRepository resourceRepository,
        ILogger<AddResourceScheduleCommandHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<Guid?> Handle(AddResourceScheduleCommand request, CancellationToken cancellationToken)
    {
        var resource = await _resourceRepository.GetByIdAsync(request.ResourceId, cancellationToken);

        if (resource is null)
        {
            _logger.LogWarning("Добавление расписания: ресурс {ResourceId} не найден", request.ResourceId);
            return null;
        }

        if (!resource.Offers.Any(o => o.Id == request.OfferId))
        {
            _logger.LogWarning(
                "Добавление расписания: у ресурса {ResourceId} нет услуги {OfferId}",
                request.ResourceId,
                request.OfferId);

            return null;
        }

        var schedule = new ResourceSchedule(Guid.NewGuid(), request.DayOfWeek, request.StartTime, request.EndTime);

        resource.AddOfferSchedule(request.OfferId, schedule);

        await _resourceRepository.UpdateAsync(resource, cancellationToken);

        _logger.LogInformation(
            "Расписание {ScheduleId} добавлено услуге {OfferId} ресурса {ResourceId}: {DayOfWeek} {StartTime}–{EndTime}",
            schedule.Id,
            request.OfferId,
            resource.Id,
            schedule.DayOfWeek,
            schedule.StartTime,
            schedule.EndTime);

        return schedule.Id;
    }
}
