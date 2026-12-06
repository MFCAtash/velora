using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Application;

public sealed record ReserveStockCommand(
    Guid StockItemId,
    string VehicleId,
    ReservationKind Kind,
    string IdempotencyKey,
    TimeSpan Ttl) : ICommand<Result<ReservationDto>>;

public sealed record ReservationDto(
    Guid Id,
    Guid StockItemId,
    string VehicleId,
    string Kind,
    string Status,
    string IdempotencyKey,
    DateTimeOffset ExpiresAt);

public sealed class ReserveStockHandler(
    IInventoryRepository repository,
    IInventoryUnitOfWork unitOfWork,
    IIdempotencyStore idempotencyStore,
    IClock clock) : ICommandHandler<ReserveStockCommand, Result<ReservationDto>>
{
    public async Task<Result<ReservationDto>> HandleAsync(
        ReserveStockCommand command,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(command.IdempotencyKey))
        {
            return Result.Failure<ReservationDto>(Error.Validation("reservation.idempotency.empty", "Idempotency-Key is required."));
        }

        // Replay safety: same key returns the already-created reservation.
        var existing = await repository.GetReservationByIdempotencyKeyAsync(command.IdempotencyKey.Trim(), cancellationToken);
        if (existing is not null)
        {
            return Result.Success(Map(existing));
        }

        // Reserve idempotency key atomically; duplicate concurrent retries collapse.
        var reserved = await idempotencyStore.TryReserveAsync(command.IdempotencyKey.Trim(), command.IdempotencyKey.Trim(), command.Ttl, cancellationToken);
        if (!reserved)
        {
            return Result.Failure<ReservationDto>(Error.Conflict("reservation.duplicate", "A reservation with this Idempotency-Key already exists."));
        }

        var stock = await repository.GetStockItemForUpdateAsync(command.StockItemId, cancellationToken);
        if (stock is null)
        {
            return Result.Failure<ReservationDto>(Error.NotFound("stock.not_found", "Stock item not found."));
        }

        if (await repository.HasActiveReservationAsync(command.StockItemId, cancellationToken))
        {
            return Result.Failure<ReservationDto>(Error.Conflict("reservation.active", "Stock unit already has an active reservation."));
        }

        var reserveResult = stock.Reserve("reservation:" + command.IdempotencyKey.Trim(), clock);
        if (reserveResult.IsFailure)
        {
            return Result.Failure<ReservationDto>(reserveResult.Error);
        }

        var reservationResult = Reservation.Create(command.StockItemId, command.VehicleId, command.Kind, command.IdempotencyKey.Trim(), command.Ttl, clock);
        if (reservationResult.IsFailure)
        {
            return Result.Failure<ReservationDto>(reservationResult.Error);
        }

        repository.AddReservation(reservationResult.Value);

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (ConcurrencyConflictException)
        {
            // Lost a race for the last unit. Honest 409; caller may retry.
            return Result.Failure<ReservationDto>(Error.Conflict("reservation.concurrency", "Concurrent reservation; no unit available."));
        }

        return Result.Success(Map(reservationResult.Value));
    }

    private static ReservationDto Map(Reservation r) => new(
        r.Id, r.StockItemId, r.VehicleId, r.Kind.ToString(), r.Status.ToString(), r.IdempotencyKey, r.ExpiresAt);
}
