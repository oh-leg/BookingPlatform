using BookingPlatform.ResourceService.Infrastructure.MongoDB;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace BookingPlatform.ResourceService.API.ExceptionHandling;

internal sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (statusCode, title) = exception switch
        {
            DatabaseUnavailableException => (StatusCodes.Status503ServiceUnavailable, "Service Unavailable"),
            ArgumentException => (StatusCodes.Status400BadRequest, "Bad Request"),
            InvalidOperationException => (StatusCodes.Status409Conflict, "Conflict"),
            _ => (StatusCodes.Status500InternalServerError, "Internal Server Error")
        };

        if (statusCode >= StatusCodes.Status500InternalServerError)
        {
            // Стектрейс пишем только в лог, клиент получает обезличенный ProblemDetails.
            _logger.LogError(
                exception,
                "Ошибка обработки {Method} {Path}: {StatusCode} (trace {TraceId})",
                httpContext.Request.Method,
                httpContext.Request.Path,
                statusCode,
                httpContext.TraceIdentifier);
        }
        else
        {
            _logger.LogWarning(
                "Запрос {Method} {Path} отклонён: {StatusCode} {Title} — {Message} (trace {TraceId})",
                httpContext.Request.Method,
                httpContext.Request.Path,
                statusCode,
                title,
                exception.Message,
                httpContext.TraceIdentifier);
        }

        var problemDetails = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = exception.Message
        };

        httpContext.Response.StatusCode = statusCode;

        await httpContext.Response.WriteAsJsonAsync(problemDetails, cancellationToken);

        return true;
    }
}
