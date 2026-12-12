using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Imports the file-only VELOXIA listings into the Commerce schema.
///
/// The import is deliberately conservative: a listing is only published as a
/// public <see cref="ListingStatus.Reference"/> offering when the source row asks
/// for it, and even then it keeps an unverified, reference-only price and is never
/// sellable. Legal approval is never granted and no price is verified or invented.
/// Images keep <c>verified: false</c> because the generator cannot inspect pixels.
/// </summary>
public static class CommerceSeeder
{
    public static async Task SeedAsync(
        CommerceDbContext dbContext,
        IClock clock,
        IConfiguration configuration,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Listings.AnyAsync(cancellationToken))
        {
            return;
        }

        var path = ResolveListingsPath(configuration);
        if (path is null || !File.Exists(path))
        {
            return;
        }

        await using var stream = File.OpenRead(path);
        using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

        if (document.RootElement.ValueKind != JsonValueKind.Array)
        {
            return;
        }

        foreach (var item in document.RootElement.EnumerateArray())
        {
            var vehicleId = item.TryGetProperty("vehicle_id", out var vehicleElement)
                ? vehicleElement.GetString()
                : null;

            if (string.IsNullOrWhiteSpace(vehicleId))
            {
                continue;
            }

            if (await dbContext.Listings.AnyAsync(
                    listing => listing.VehicleId == vehicleId,
                    cancellationToken))
            {
                continue;
            }

            var concept = item.TryGetProperty("concept", out var conceptElement)
                && conceptElement.ValueKind == JsonValueKind.True;
            var markets = item.TryGetProperty("markets", out var marketsElement)
                && marketsElement.ValueKind == JsonValueKind.Array
                    ? marketsElement.EnumerateArray().Select(value => value.GetString() ?? string.Empty)
                    : [];

            var listingResult = Listing.Create(
                vehicleId,
                concept ? ListingType.Concept : ListingType.Sale,
                "USD",
                markets,
                clock);

            if (listingResult.IsFailure)
            {
                continue;
            }

            var listing = listingResult.Value;

            if (!concept && item.TryGetProperty("price", out var price) && price.ValueKind == JsonValueKind.Object)
            {
                var input = new ListingPriceInput(
                    ReadDecimal(price, "base_price"),
                    ReadDecimal(price, "market_price"),
                    ReadDecimal(price, "estimated_landed_price"),
                    ReadDecimal(price, "final_price_usd"),
                    ReadString(price, "currency") ?? "USD",
                    ReadString(price, "source"),
                    ReadDate(price, "updated_at"),
                    ReadBool(price, "is_estimated"),
                    ReadBool(price, "sellable"),
                    ReadString(price, "verified_by"),
                    ReadString(price, "destination_country"),
                    ReadDecimal(price, "fx_rate"),
                    ReadString(price, "fx_from"),
                    ReadString(price, "fx_to"),
                    ReadDateOnly(price, "fx_date"),
                    price.TryGetProperty("costs", out var costs) ? costs.GetRawText() : "[]",
                    price.TryGetProperty("variants", out var variants) ? variants.GetRawText() : "[]");

                try
                {
                    listing.SetPrice(input, clock);
                }
                catch (DomainException)
                {
                    // A reference-only row must not stop the import; the listing
                    // stays draft with no price and is reported by readiness.
                }
            }

            if (item.TryGetProperty("images", out var images) && images.ValueKind == JsonValueKind.Array)
            {
                var imageInputs = images.EnumerateArray()
                    .Select(image => new ListingImageInput(
                        ReadString(image, "file"),
                        ReadString(image, "originalName"),
                        ReadString(image, "angle"),
                        ReadString(image, "source"),
                        ReadString(image, "license"),
                        false,
                        null))
                    .ToList();

                listing.ReplaceImages(imageInputs, clock);
            }

            if (item.TryGetProperty("notes", out var notes) && notes.ValueKind == JsonValueKind.String)
            {
                listing.SetNotes(notes.GetString(), clock);
            }

            // Only an explicit source request publishes the listing, and only as a
            // reference offering: the price stays unverified and the listing stays
            // unsellable. A failed publish (for example a missing price) is left as a
            // draft and reported by readiness.
            if (IsReferenceStatus(ReadString(item, "status")))
            {
                listing.PublishAsReference(clock);
            }

            dbContext.Listings.Add(listing);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static string? ResolveListingsPath(IConfiguration configuration)
    {
        var configured = configuration["Commerce:ListingsPath"];
        if (!string.IsNullOrWhiteSpace(configured))
        {
            return Path.GetFullPath(configured);
        }

        var directory = new DirectoryInfo(Directory.GetCurrentDirectory());
        for (var depth = 0; depth < 6 && directory is not null; depth += 1)
        {
            var candidate = Path.Combine(directory.FullName, "data", "listings", "veloxia-30.listings.json");
            if (File.Exists(candidate))
            {
                return candidate;
            }

            directory = directory.Parent;
        }

        return null;
    }

    private static bool IsReferenceStatus(string? status) =>
        string.Equals(status, nameof(ListingStatus.Reference), StringComparison.OrdinalIgnoreCase);

    private static string? ReadString(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static decimal? ReadDecimal(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.Number
            ? value.GetDecimal()
            : null;

    private static bool ReadBool(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.True;

    private static DateTimeOffset? ReadDate(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
        && DateTimeOffset.TryParse(value.GetString(), out var parsed)
            ? parsed
            : null;

    private static DateOnly? ReadDateOnly(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
        && DateOnly.TryParse(value.GetString(), out var parsed)
            ? parsed
            : null;
}
