using BookingPlatform.BookingService.Application.Interfaces;
using BookingPlatform.BookingService.Domain.Exceptions;
using MediatR;

namespace BookingPlatform.BookingService.Application.Bookings.Confirm;

public sealed class ConfirmBookingCommandHandler : IRequestHandler<ConfirmBookingCommand, BookingResponse>
{
    private readonly IBookingRepository _bookingRepository;
    private readonly ICurrentUser _currentUser;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<ConfirmBookingCommandHandler> _logger;

    public ConfirmBookingCommandHandler(
        IBookingRepository bookingRepository,
        ICurrentUser currentUser,
        TimeProvider timeProvider,
        ILogger<ConfirmBookingCommandHandler> logger)
    {
        _bookingRepository = bookingRepository;
        _currentUser = currentUser;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<BookingResponse> Handle(ConfirmBookingCommand request, CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAdmin)
            throw new ForbiddenBookingActionException("Подтверждать брони может только администратор.");

        var booking = await _bookingRepository.GetByIdAsync(request.BookingId, cancellationToken)
            ?? throw new BookingNotFoundException("Бронь не найдена.");

        var previousStatus = booking.Status;

        booking.Confirm(_currentUser.UserId, _timeProvider.GetUtcNow());

        await _bookingRepository.UpdateAsync(booking, cancellationToken);

        _logger.LogInformation(
            "Бронь {BookingId} подтверждена: {PreviousStatus} → {Status}, администратор {UserId}",
            booking.Id,
            previousStatus,
            booking.Status,
            _currentUser.UserId);

        return booking.ToResponse();
    }
}
