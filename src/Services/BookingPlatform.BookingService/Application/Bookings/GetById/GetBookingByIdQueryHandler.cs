using BookingPlatform.BookingService.Application.Interfaces;
using BookingPlatform.BookingService.Domain.Exceptions;
using MediatR;

namespace BookingPlatform.BookingService.Application.Bookings.GetById;

public sealed class GetBookingByIdQueryHandler : IRequestHandler<GetBookingByIdQuery, BookingResponse>
{
    private readonly IBookingRepository _bookingRepository;
    private readonly ICurrentUser _currentUser;
    private readonly ILogger<GetBookingByIdQueryHandler> _logger;

    public GetBookingByIdQueryHandler(
        IBookingRepository bookingRepository,
        ICurrentUser currentUser,
        ILogger<GetBookingByIdQueryHandler> logger)
    {
        _bookingRepository = bookingRepository;
        _currentUser = currentUser;
        _logger = logger;
    }

    public async Task<BookingResponse> Handle(GetBookingByIdQuery request, CancellationToken cancellationToken)
    {
        _logger.LogDebug(
            "Чтение брони {BookingId} пользователем {UserId}",
            request.BookingId,
            _currentUser.UserId);

        var booking = await _bookingRepository.GetByIdAsync(request.BookingId, cancellationToken) ?? throw new BookingNotFoundException("Бронь не найдена.");

        booking.EnsureCanView(_currentUser.UserId, _currentUser.IsAdmin);

        return booking.ToResponse();
    }
}
