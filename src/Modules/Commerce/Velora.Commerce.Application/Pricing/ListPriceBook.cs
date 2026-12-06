using Velora.BuildingBlocks.Application;
using Velora.Commerce.Domain.Pricing;

namespace Velora.Commerce.Application.Pricing;

public sealed record ListPriceBookQuery(string? VehicleId = null, int Take = 50)
    : IQuery<IReadOnlyList<PriceBookEntryDto>>;

public sealed record PriceBookEntryDto(
    Guid Id,
    string VehicleId,
    string? Variant,
    string Currency,
    decimal? BasePrice,
    decimal? MarketPrice,
    decimal? EstimatedLandedPrice,
    decimal? FinalPriceUsd,
    bool IsEstimated,
    bool Sellable,
    bool Verified,
    string? VerifiedBy,
    string? Source,
    DateTimeOffset? PriceUpdatedAt,
    DateTimeOffset RecordedAt)
{
    public static PriceBookEntryDto FromDomain(PriceBookEntry entry) => new(
        entry.Id,
        entry.VehicleId,
        entry.Variant,
        entry.Currency,
        entry.BasePrice,
        entry.MarketPrice,
        entry.EstimatedLandedPrice,
        entry.FinalPriceUsd,
        entry.IsEstimated,
        entry.Sellable,
        entry.Verified,
        entry.VerifiedBy,
        entry.Source,
        entry.PriceUpdatedAt,
        entry.RecordedAt);
}

public sealed class ListPriceBookHandler(IPriceBookRepository repository)
    : IQueryHandler<ListPriceBookQuery, IReadOnlyList<PriceBookEntryDto>>
{
    public async Task<IReadOnlyList<PriceBookEntryDto>> HandleAsync(
        ListPriceBookQuery query,
        CancellationToken cancellationToken = default)
    {
        var take = Math.Clamp(query.Take, 1, 200);
        var entries = await repository.ListAsync(query.VehicleId, take, cancellationToken);
        return entries.Select(PriceBookEntryDto.FromDomain).ToList();
    }
}
