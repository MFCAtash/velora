using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record SearchNoResultItemDto(string Query, long Count, DateTimeOffset FirstSeenAt, DateTimeOffset LastSeenAt);

public sealed record SearchNoResultAggregateInput(string QueryHash, string QueryText, DateTimeOffset Now);

public sealed record ListSearchNoResultsQuery(int Limit = 20) : IQuery<IReadOnlyList<SearchNoResultItemDto>>;

public sealed class ListSearchNoResultsHandler(IVehicleRepository repository)
    : IQueryHandler<ListSearchNoResultsQuery, IReadOnlyList<SearchNoResultItemDto>>
{
    private const int MaxLimit = 100;

    public Task<IReadOnlyList<SearchNoResultItemDto>> HandleAsync(
        ListSearchNoResultsQuery query,
        CancellationToken cancellationToken = default) =>
        repository.ListSearchNoResultsAsync(Math.Clamp(query.Limit, 1, MaxLimit), cancellationToken);
}

public sealed record ListSimilarVehiclesQuery(string VehicleId, int Limit = 6)
    : IQuery<Result<IReadOnlyList<VehicleCardDto>>>;

/// <summary>
/// "More like this" by verified taxonomy only (same body type / fuel type / brand / drivetrain),
/// never by price, VIN or behavioural profiling. Deterministic ordering keeps the card stable.
/// Unknown or non-public vehicles return the same 404 as public detail (no existence leak).
/// </summary>
public sealed class ListSimilarVehiclesHandler(IVehicleRepository repository)
    : IQueryHandler<ListSimilarVehiclesQuery, Result<IReadOnlyList<VehicleCardDto>>>
{
    private const int MaxLimit = 12;

    public async Task<Result<IReadOnlyList<VehicleCardDto>>> HandleAsync(
        ListSimilarVehiclesQuery query,
        CancellationToken cancellationToken = default)
    {
        var source = await repository.GetPublicByIdAsync(query.VehicleId, cancellationToken);
        if (source is null)
        {
            return Result.Failure<IReadOnlyList<VehicleCardDto>>(
                Error.NotFound("vehicle.not_found", "The vehicle was not found."));
        }

        var limit = Math.Clamp(query.Limit, 1, MaxLimit);
        var similar = await repository.ListSimilarAsync(query.VehicleId, limit, cancellationToken);
        return Result.Success<IReadOnlyList<VehicleCardDto>>(
            similar.Select(VehicleDtoMapper.ToCard).ToList());
    }
}

/// <summary>Shared normalization/hash rules for the aggregate no-result metric.</summary>
public static class SearchNoResultMetric
{
    public const int MinQueryLength = 2;
    public const int MaxQueryLength = 120;

    /// <summary>
    /// Returns null when the query is too short/long or empty after normalization; otherwise the
    /// deterministic SHA-256 hash and bounded normalized text. No user/session data is included.
    /// </summary>
    public static SearchNoResultAggregateInput? Create(string? rawQuery, DateTimeOffset now)
    {
        var normalized = SearchTextNormalizer.Normalize(rawQuery);
        if (normalized.Length < MinQueryLength) return null;
        if (normalized.Length > MaxQueryLength) normalized = normalized[..MaxQueryLength];

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(normalized))).ToLowerInvariant();
        return new SearchNoResultAggregateInput(hash, normalized, now);
    }

    public static string FormatCount(long count) => count.ToString(CultureInfo.InvariantCulture);
}

public static class VehicleSearchResultMetadata
{
    /// <summary>Stable label for logs/tests; the API never exposes semantic embeddings.</summary>
    public const string Method = "lexical+rfc-trigram-rrf";
}
