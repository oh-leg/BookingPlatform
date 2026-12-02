using BookingPlatform.ResourceService.Application.Interfaces;
using BookingPlatform.ResourceService.Domain.Entities;
using MediatR;

namespace BookingPlatform.ResourceService.Application.Resources.AddOffer;

public sealed class AddResourceOfferCommandHandler : IRequestHandler<AddResourceOfferCommand, Guid?>
{
    private readonly IResourceRepository _resourceRepository;
    private readonly ILogger<AddResourceOfferCommandHandler> _logger;

    public AddResourceOfferCommandHandler(
        IResourceRepository resourceRepository,
        ILogger<AddResourceOfferCommandHandler> logger)
    {
        _resourceRepository = resourceRepository;
        _logger = logger;
    }

    public async Task<Guid?> Handle(AddResourceOfferCommand request, CancellationToken cancellationToken)
    {
        var resource = await _resourceRepository.GetByIdAsync(request.ResourceId, cancellationToken);

        if (resource is null)
        {
            _logger.LogWarning("Добавление услуги: ресурс {ResourceId} не найден", request.ResourceId);
            return null;
        }

        var offer = new ResourceOffer(Guid.NewGuid(), request.Name, request.DurationMinutes, request.Price, request.Currency, request.BufferBeforeMinutes, request.BufferAfterMinutes, request.CancellationDeadlineHours, request.RequiresConfirmation, request.Description);

        resource.AddOffer(offer);

        await _resourceRepository.UpdateAsync(resource, cancellationToken);

        _logger.LogInformation(
            "Услуга {OfferId} ({OfferName}, {DurationMinutes} мин, {Price} {Currency}) добавлена ресурсу {ResourceId}",
            offer.Id,
            offer.Name,
            offer.DurationMinutes,
            offer.Price,
            offer.Currency,
            resource.Id);

        return offer.Id;
    }
}
