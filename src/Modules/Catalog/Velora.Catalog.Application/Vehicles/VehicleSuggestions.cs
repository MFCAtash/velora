using Velora.BuildingBlocks.Application;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record ListVehicleSuggestionsQuery(string Search, int Limit = 8) : IQuery<IReadOnlyList<VehicleSuggestionDto>>;

/// <summary>
/// Autocomplete suggestion. Only verified catalog identity; no price/listing/VIN (ADR-006).
/// Kinds: brand | model | trim | vehicle.
/// </summary>
public sealed record VehicleSuggestionDto(
    string Kind,
    string Label,
    string Subtitle,
    string Value,
    string BrandSlug,
    string? ModelSlug);

public sealed class ListVehicleSuggestionsHandler(IVehicleRepository repository)
    : IQueryHandler<ListVehicleSuggestionsQuery, IReadOnlyList<VehicleSuggestionDto>>
{
    private const int MaxLimit = 20;
    private const int CandidateLimit = 100;

    public async Task<IReadOnlyList<VehicleSuggestionDto>> HandleAsync(
        ListVehicleSuggestionsQuery query,
        CancellationToken cancellationToken = default)
    {
        var trimmed = query.Search?.Trim() ?? string.Empty;
        if (trimmed.Length == 0) return [];

        var limit = Math.Clamp(query.Limit, 1, MaxLimit);

        // Suggestions are derived from the same ranked read model as search, bounded to one page
        // so autocomplete stays O(page) instead of loading the whole catalog (ADR-032).
        var candidates = await repository.ListAsync(
            new VehicleQuery(Page: 1, PageSize: CandidateLimit, Brand: null, Search: trimmed, BodyType: null, FuelType: null),
            cancellationToken);
        var vehicles = candidates.Items;
        if (vehicles.Count == 0) return [];

        var scored = new List<(VehicleSuggestionDto Suggestion, int Score, string SortKey)>();

        // Brand suggestions
        foreach (var brand in vehicles
                     .GroupBy(v => v.BrandSlug, StringComparer.OrdinalIgnoreCase)
                     .Select(g => g.First()))
        {
            var score = Math.Max(
                VehicleSearchScorer.ScoreText(brand.BrandName, trimmed, weight: 12),
                VehicleSearchScorer.ScoreText(brand.BrandSlug, trimmed, weight: 12));
            if (score <= 0) continue;

            scored.Add((
                new VehicleSuggestionDto(
                    Kind: "brand",
                    Label: brand.BrandName,
                    Subtitle: brand.BrandSlug,
                    Value: brand.BrandSlug,
                    BrandSlug: brand.BrandSlug,
                    ModelSlug: null),
                score,
                brand.BrandName));
        }

        // Model suggestions
        foreach (var model in vehicles
                     .GroupBy(v => (v.BrandSlug, v.ModelSlug), BrandModelComparer.Instance)
                     .Select(g => g.First()))
        {
            var score = Math.Max(
                VehicleSearchScorer.ScoreText(model.ModelName, trimmed, weight: 12),
                VehicleSearchScorer.ScoreText($"{model.BrandName} {model.ModelName}", trimmed, weight: 12));
            if (score <= 0) continue;

            scored.Add((
                new VehicleSuggestionDto(
                    Kind: "model",
                    Label: model.ModelName,
                    Subtitle: model.BrandName,
                    Value: $"{model.BrandName} {model.ModelName}",
                    BrandSlug: model.BrandSlug,
                    ModelSlug: model.ModelSlug),
                score,
                $"{model.BrandName} {model.ModelName}"));
        }

        // Trim suggestions
        foreach (var trim in vehicles
                     .Where(v => !string.IsNullOrWhiteSpace(v.TrimName))
                     .GroupBy(v => (v.BrandSlug, v.ModelSlug, v.TrimSlug ?? v.TrimName ?? string.Empty), BrandModelTrimComparer.Instance)
                     .Select(g => g.First()))
        {
            var score = VehicleSearchScorer.ScoreText($"{trim.ModelName} {trim.TrimName}", trimmed, weight: 8);
            if (score <= 0) continue;

            scored.Add((
                new VehicleSuggestionDto(
                    Kind: "trim",
                    Label: trim.TrimName ?? string.Empty,
                    Subtitle: $"{trim.BrandName} {trim.ModelName}",
                    Value: $"{trim.BrandName} {trim.ModelName} {trim.TrimName}",
                    BrandSlug: trim.BrandSlug,
                    ModelSlug: trim.ModelSlug),
                score,
                $"{trim.BrandName} {trim.ModelName} {trim.TrimName}"));
        }

        // Full vehicle suggestions (top matches; reuse vehicle scorer)
        foreach (var vehicle in vehicles)
        {
            var score = VehicleSearchScorer.Score(vehicle, trimmed);
            if (score <= 0) continue;

            scored.Add((
                new VehicleSuggestionDto(
                    Kind: "vehicle",
                    Label: string.Join(' ', new[] { vehicle.BrandName, vehicle.ModelName }
                        .Concat(
                            string.IsNullOrWhiteSpace(vehicle.TrimName)
                                || string.Equals(vehicle.TrimName, vehicle.ModelName, StringComparison.OrdinalIgnoreCase)
                                ? []
                                : [vehicle.TrimName])
                        .Where(s => !string.IsNullOrWhiteSpace(s))),
                    Subtitle: $"{vehicle.ModelYear} · {vehicle.BodyType}",
                    Value: vehicle.Id,
                    BrandSlug: vehicle.BrandSlug,
                    ModelSlug: vehicle.ModelSlug),
                score + 4,
                vehicle.Id));
        }

        return scored
            .OrderByDescending(s => s.Score)
            .ThenBy(s => s.Suggestion.Kind, StringComparer.Ordinal)
            .ThenBy(s => s.SortKey, StringComparer.OrdinalIgnoreCase)
            .Take(limit)
            .Select(s => s.Suggestion)
            .ToList();
    }

    private sealed class BrandModelComparer : IEqualityComparer<(string BrandSlug, string ModelSlug)>
    {
        public static readonly BrandModelComparer Instance = new();

        public bool Equals((string BrandSlug, string ModelSlug) x, (string BrandSlug, string ModelSlug) y) =>
            string.Equals(x.BrandSlug, y.BrandSlug, StringComparison.OrdinalIgnoreCase)
            && string.Equals(x.ModelSlug, y.ModelSlug, StringComparison.OrdinalIgnoreCase);

        public int GetHashCode((string BrandSlug, string ModelSlug) obj) =>
            HashCode.Combine(obj.BrandSlug.ToUpperInvariant(), obj.ModelSlug.ToUpperInvariant());
    }

    private sealed class BrandModelTrimComparer : IEqualityComparer<(string BrandSlug, string ModelSlug, string Trim)>
    {
        public static readonly BrandModelTrimComparer Instance = new();

        public bool Equals((string BrandSlug, string ModelSlug, string Trim) x, (string BrandSlug, string ModelSlug, string Trim) y) =>
            string.Equals(x.BrandSlug, y.BrandSlug, StringComparison.OrdinalIgnoreCase)
            && string.Equals(x.ModelSlug, y.ModelSlug, StringComparison.OrdinalIgnoreCase)
            && string.Equals(x.Trim, y.Trim, StringComparison.OrdinalIgnoreCase);

        public int GetHashCode((string BrandSlug, string ModelSlug, string Trim) obj) =>
            HashCode.Combine(obj.BrandSlug.ToUpperInvariant(), obj.ModelSlug.ToUpperInvariant(), obj.Trim.ToUpperInvariant());
    }
}
