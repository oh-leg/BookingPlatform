using BookingPlatform.BookingService.Application.Interfaces;
using BookingPlatform.BookingService.Domain.Exceptions;
using MediatR;

namespace BookingPlatform.BookingService.Application.Bookings.Cancel;

public sealed class CancelBookingCommandHandler : IRequestHandler<CancelBookingCommand, BookingResponse>
{
    private readonly IBookingRepository _bookingRepository;
    private readonly ICurrentUser _currentUser;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<CancelBookingCommandHandler> _logger;

    public CancelBookingCommandHandler(
        IBookingRepository bookingRepository,
        ICurrentUser currentUser,
        TimeProvider timeProvider,
        ILogger<CancelBookingCommandHandler> logger)
    {
        _bookingRepository = bookingRepository;
        _currentUser = currentUser;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<BookingResponse> Handle(CancelBookingCommand request, CancellationToken cancellationToken)
    {
        var booking = await _bookingRepository.GetByIdAsync(request.BookingId, cancellationToken)
            ?? throw new BookingNotFoundException("Бронь не найдена.");

        var previousStatus = booking.Status;

        booking.Cancel(_currentUser.UserId, _currentUser.IsAdmin, _timeProvider.GetUtcNow(), request.Reason);

        await _bookingRepository.UpdateAsync(booking, cancellationToken);

        _logger.LogInformation(
            "Бронь {BookingId} отменена: {PreviousStatus} → {Status}, инициатор {UserId} (админ: {IsAdmin}), причина: {Reason}",
            booking.Id,
            previousStatus,
            booking.Status,
            _currentUser.UserId,
            _currentUser.IsAdmin,
            string.IsNullOrWhiteSpace(request.Reason) ? "не указана" : request.Reason);

        return booking.ToResponse();
    }
}
