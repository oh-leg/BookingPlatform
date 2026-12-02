using BookingPlatform.BookingService.Application.Interfaces;
using MediatR;

namespace BookingPlatform.BookingService.Application.Bookings.GetMy;

public sealed class GetMyBookingsQueryHandler : IRequestHandler<GetMyBookingsQuery, IReadOnlyList<BookingResponse>>
{
    private readonly IBookingRepository _bookingRepository;
    private readonly ICurrentUser _currentUser;
    private readonly ILogger<GetMyBookingsQueryHandler> _logger;

    public GetMyBookingsQueryHandler(
        IBookingRepository bookingRepository,
        ICurrentUser currentUser,
        ILogger<GetMyBookingsQueryHandler> logger)
    {
        _bookingRepository = bookingRepository;
        _currentUser = currentUser;
        _logger = logger;
    }

    public async Task<IReadOnlyList<BookingResponse>> Handle(GetMyBookingsQuery request, CancellationToken cancellationToken)
    {
        if (request.From.HasValue && request.To.HasValue && request.To <= request.From)
            throw new ArgumentException("Конец периода должен быть больше начала.");

        var bookings = await _bookingRepository.GetByUserAsync(
            _currentUser.UserId,
            request.Status,
            request.From,
            request.To,
            cancellationToken);

        _logger.LogDebug(
            "Мои брони пользователя {UserId}: статус {Status}, период {From}–{To}, найдено {Count}",
            _currentUser.UserId,
            request.Status?.ToString() ?? "любой",
            request.From?.ToString("o") ?? "без ограничения",
            request.To?.ToString("o") ?? "без ограничения",
            bookings.Count);

        return bookings.Select(x => x.ToResponse()).ToList();
    }
}
