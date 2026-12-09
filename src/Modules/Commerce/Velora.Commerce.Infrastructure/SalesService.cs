using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.Sales;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// MVP-0 manual sales slice: lead (purchase request) + immutable quotation snapshot + expiry +
/// accept/reject + content hash + printable document + append-only CRM + CSV + transactional outbox.
/// No payments, no card data, no automatic inventory changes, no invented vehicle data.
/// </summary>
public sealed class SalesService(
    CommerceDbContext dbContext,
    IVehicleInfoLookup vehicleInfoLookup,
    IClock clock) : ISalesService
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);
    private static readonly Regex CardLikeSequence = new(@"\b(?:\d[ -]*?){13,19}\b", RegexOptions.Compiled, TimeSpan.FromMilliseconds(100));

    private static readonly string[] ProhibitedSecretMarkers =
    [
        "cvv", "cvc", "cardnumber", "pan:", "password=", "api_key", "apikey",
        "secret=", "private key", "BEGIN PRIVATE KEY", "BEGIN RSA PRIVATE KEY",
    ];

    public async Task<Result<PurchaseRequestDto>> CreatePurchaseRequestAsync(
        Guid? ownerUserId,
        CreatePurchaseRequestInput input,
        CancellationToken cancellationToken = default)
    {
        if (input is null) return Result.Failure<PurchaseRequestDto>(Error.Validation("purchase_request.required", "Request body required."));

        var vehicleId = Trim(input.VehicleId, 200);
        var customerName = Trim(input.CustomerName, PurchaseRequest.MaxNameLength);
        var customerEmail = Trim(input.CustomerEmail, PurchaseRequest.MaxEmailLength);
        var customerPhone = Trim(input.CustomerPhone, PurchaseRequest.MaxPhoneLength);
        var note = Trim(input.Note, PurchaseRequest.MaxNoteLength);

        if (vehicleId.Length == 0) return Result.Failure<PurchaseRequestDto>(Error.Validation("purchase_request.vehicle_required", "Vehicle id is required."));
        if (customerName.Length == 0) return Result.Failure<PurchaseRequestDto>(Error.Validation("purchase_request.name_required", "Customer name is required."));
        if (customerEmail.Length == 0 || !customerEmail.Contains('@') || customerEmail.Any(char.IsWhiteSpace))
        {
            return Result.Failure<PurchaseRequestDto>(Error.Validation("purchase_request.email_invalid", "A valid customer email is required."));
        }

        if (customerPhone.Length == 0) return Result.Failure<PurchaseRequestDto>(Error.Validation("purchase_request.phone_required", "Customer phone is required."));

        var prohibited = CheckProhibited(customerName, customerPhone, note) ?? CheckSecretsOnly(customerEmail);
        if (prohibited is not null) return Result.Failure<PurchaseRequestDto>(prohibited);

        var phoneDigits = new string(customerPhone.Where(char.IsDigit).ToArray());
        if (phoneDigits.Length >= 13 && phoneDigits.Length <= 19 && CardLikeSequence.IsMatch(customerPhone))
        {
            return Result.Failure<PurchaseRequestDto>(Error.Validation("purchase_request.card_data_rejected", "Card-like number sequences are not accepted."));
        }

        var vehicle = await vehicleInfoLookup.GetAsync(vehicleId, cancellationToken);
        if (vehicle is null) return Result.Failure<PurchaseRequestDto>(Error.NotFound("purchase_request.vehicle_not_found", "No catalog vehicle with this id."));

        var id = Guid.CreateVersion7();
        var now = clock.UtcNow;
        var request = PurchaseRequest.Create(id, ownerUserId, vehicleId, customerName, customerEmail, customerPhone, note, now);

        dbContext.PurchaseRequests.Add(request);
        AddActivity(id, "Received", ownerUserId?.ToString() ?? "customer", "Purchase request received.", now);
        AddOutbox("sales.purchase_request.created", new { purchaseRequestId = id, vehicleId, ownerUserId }, now);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(request));
    }

    public async Task<Result<IReadOnlyList<PurchaseRequestDto>>> ListLeadsAsync(CancellationToken cancellationToken = default)
    {
        var items = await dbContext.PurchaseRequests
            .AsNoTracking()
            .OrderByDescending(x => x.CreatedAt)
            .Take(500)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<PurchaseRequestDto>>(items.Select(ToDto).ToList());
    }

    public async Task<Result<PurchaseRequestDto>> GetLeadAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var request = await dbContext.PurchaseRequests.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        return request is null
            ? Result.Failure<PurchaseRequestDto>(Error.NotFound("purchase_request.not_found", "The purchase request was not found."))
            : Result.Success(ToDto(request));
    }

    public async Task<Result<QuotationDto>> CreateQuotationAsync(
        Guid purchaseRequestId,
        CreateQuotationInput input,
        string createdBy,
        CancellationToken cancellationToken = default)
    {
        if (input is null) return Result.Failure<QuotationDto>(Error.Validation("quotation.required", "Request body required."));

        var purchaseRequest = await dbContext.PurchaseRequests.FirstOrDefaultAsync(x => x.Id == purchaseRequestId, cancellationToken);
        if (purchaseRequest is null) return Result.Failure<QuotationDto>(Error.NotFound("purchase_request.not_found", "The purchase request was not found."));

        var currency = (input.Currency ?? string.Empty).Trim().ToUpperInvariant();
        if (currency.Length != 3 || !currency.All(char.IsLetter))
        {
            return Result.Failure<QuotationDto>(Error.Validation("quotation.currency_invalid", "Currency must be a 3-letter ISO code."));
        }

        if (!IsValidMoney(input.BasePrice) || !IsValidMoney(input.AdditionalPrice))
        {
            return Result.Failure<QuotationDto>(Error.Validation("quotation.price_invalid", "Prices must be finite non-negative amounts."));
        }

        // Tax may be zero but never negative; it is staff-entered, server-computed total keeps arithmetic consistent.
        if (!IsValidMoney(input.Tax)) return Result.Failure<QuotationDto>(Error.Validation("quotation.tax_invalid", "Tax must be a finite non-negative amount."));

        var notes = Trim(input.Notes, 2000);
        var trimName = Trim(input.TrimName, 120);
        var prohibited = CheckProhibited(notes, trimName);
        if (prohibited is not null) return Result.Failure<QuotationDto>(prohibited);

        var vehicle = await vehicleInfoLookup.GetAsync(purchaseRequest.VehicleId, cancellationToken);
        if (vehicle is null) return Result.Failure<QuotationDto>(Error.NotFound("purchase_request.vehicle_not_found", "No catalog vehicle with this id."));

        var now = clock.UtcNow;
        var brandName = !string.IsNullOrWhiteSpace(vehicle.BrandName) ? vehicle.BrandName : Trim(input.BrandName, 120);
        var modelName = !string.IsNullOrWhiteSpace(vehicle.ModelName) ? vehicle.ModelName : Trim(input.ModelName, 120);
        var modelYear = vehicle.ModelYear ?? input.ModelYear ?? 0;

        if (brandName.Length == 0) return Result.Failure<QuotationDto>(Error.Validation("quotation.brand_required", "Brand name is required."));
        if (modelName.Length == 0) return Result.Failure<QuotationDto>(Error.Validation("quotation.model_required", "Model name is required."));
        if (modelYear is < 1885 or > 2200) return Result.Failure<QuotationDto>(Error.Validation("quotation.model_year_invalid", "Model year is invalid."));

        var total = input.BasePrice + input.AdditionalPrice + input.Tax;
        if (!IsValidMoney(total)) return Result.Failure<QuotationDto>(Error.Validation("quotation.total_invalid", "Total is invalid."));

        var actor = createdBy.Trim();
        if (actor.Length == 0) return Result.Failure<QuotationDto>(Error.Validation("quotation.actor_required", "A named actor is required."));

        var snapshot = new QuotationSnapshot(
            purchaseRequest.VehicleId,
            brandName,
            modelName,
            modelYear,
            trimName,
            currency,
            decimal.Round(input.BasePrice, 2),
            decimal.Round(input.AdditionalPrice, 2),
            decimal.Round(input.Tax, 2),
            decimal.Round(total, 2),
            actor, // price verified by the authenticated staff caller attesting a verified source
            now,
            notes);

        var snapshotJson = JsonSerializer.Serialize(snapshot, SerializerOptions);
        var contentSha256 = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(snapshotJson))).ToLowerInvariant();

        var id = Guid.CreateVersion7();
        var reference = $"QT-{now.Year}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(4))}";
        var quotation = Quotation.Create(
            id,
            purchaseRequest.Id,
            purchaseRequest.OwnerUserId,
            reference,
            snapshotJson,
            contentSha256,
            actor,
            now);

        dbContext.Quotations.Add(quotation);

        _ = purchaseRequest.Transition(PurchaseRequestStatus.Quoted, now); // allowed from Received/Contacted; terminal states are not reopened

        AddActivity(purchaseRequest.Id, "QuotationSent", actor, $"Quotation {reference} sent; sha256={contentSha256}", now);
        AddOutbox("sales.quotation.sent", new { quotationId = id, purchaseRequestId, reference, contentSha256 }, now);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<QuotationDto>> GetQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default)
    {
        var quotation = await dbContext.Quotations.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null) return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));

        if (!isStaff && quotation.OwnerUserId != actorUserId)
        {
            // No existence leak; anti-IDOR.
            return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<IReadOnlyList<QuotationDto>>> ListQuotationsAsync(CancellationToken cancellationToken = default)
    {
        var items = await dbContext.Quotations
            .AsNoTracking()
            .OrderByDescending(x => x.CreatedAt)
            .Take(500)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<QuotationDto>>(items.Select(ToDto).ToList());
    }

    public async Task<Result<IReadOnlyList<QuotationDto>>> ListMyQuotationsAsync(Guid ownerUserId, CancellationToken cancellationToken = default)
    {
        var items = await dbContext.Quotations
            .AsNoTracking()
            .Where(x => x.OwnerUserId == ownerUserId)
            .OrderByDescending(x => x.CreatedAt)
            .Take(200)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<QuotationDto>>(items.Select(ToDto).ToList());
    }

    public async Task<Result<QuotationDto>> AcceptQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        string respondedBy,
        CancellationToken cancellationToken = default)
    {
        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null || (!isStaff && quotation.OwnerUserId != actorUserId))
        {
            return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        var now = clock.UtcNow;
        var result = quotation.Accept(respondedBy, now);
        if (result.IsFailure) return Result.Failure<QuotationDto>(result.Error);

        var purchaseRequest = await dbContext.PurchaseRequests.FirstOrDefaultAsync(x => x.Id == quotation.PurchaseRequestId, cancellationToken);
        if (purchaseRequest is not null)
        {
            // Best-effort CRM stage move; terminal states are not reopened.
            if (purchaseRequest.Status == PurchaseRequestStatus.Quoted)
            {
                purchaseRequest.Transition(PurchaseRequestStatus.Accepted, now);
            }
        }

        AddActivity(quotation.PurchaseRequestId, "QuotationAccepted", respondedBy, $"Quotation {quotation.Reference} accepted; sha256={quotation.ContentSha256}", now);
        AddOutbox("sales.quotation.accepted", new { quotationId = id, purchaseRequestId = quotation.PurchaseRequestId, quotation.Reference, quotation.ContentSha256 }, now);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<QuotationDto>> RejectQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        string respondedBy,
        CancellationToken cancellationToken = default)
    {
        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null || (!isStaff && quotation.OwnerUserId != actorUserId))
        {
            return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        var now = clock.UtcNow;
        var result = quotation.Reject(respondedBy, now);
        if (result.IsFailure) return Result.Failure<QuotationDto>(result.Error);

        AddActivity(quotation.PurchaseRequestId, "QuotationRejected", respondedBy, $"Quotation {quotation.Reference} rejected.", now);
        AddOutbox("sales.quotation.rejected", new { quotationId = id, purchaseRequestId = quotation.PurchaseRequestId, quotation.Reference }, now);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<string>> RenderQuotationDocumentHtmlAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default)
    {
        var quotation = await dbContext.Quotations.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null || (!isStaff && quotation.OwnerUserId != actorUserId))
        {
            return Result.Failure<string>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        var snapshot = JsonSerializer.Deserialize<QuotationSnapshot>(quotation.SnapshotJson, SerializerOptions)
            ?? new QuotationSnapshot(string.Empty, string.Empty, string.Empty, 0, string.Empty, string.Empty, 0, 0, 0, 0, string.Empty, quotation.CreatedAt, string.Empty);

        string money(decimal value) => value.ToString("N2", CultureInfo.InvariantCulture);
        string encode(string value) => System.Net.WebUtility.HtmlEncode(value);

        var html = $$"""
        <!DOCTYPE html>
        <html lang="en" dir="auto">
        <head>
          <meta charset="utf-8">
          <title>Quotation {{encode(quotation.Reference)}}</title>
          <style>
            body { font-family: system-ui, sans-serif; margin: 32px; color: #111; }
            table { border-collapse: collapse; width: 100%; }
            td, th { border: 1px solid #ccc; padding: 6px 10px; text-align: start; }
            h1 { font-size: 22px; }
            .muted { color: #666; font-size: 12px; }
            .totals td.num, td.num { text-align: end; font-variant-numeric: tabular-nums; }
          </style>
        </head>
        <body>
          <h1>VELORA — Quotation {{encode(quotation.Reference)}}</h1>
          <p class="muted">
            Status: {{encode(quotation.Status.ToString())}} ·
            Created: {{quotation.CreatedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}} ·
            Expires: {{quotation.ExpiresAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}}
          </p>

          <h2>Vehicle</h2>
          <table>
            <tr><th>Vehicle id</th><td>{{encode(snapshot.VehicleId)}}</td></tr>
            <tr><th>Brand / Model</th><td>{{encode(snapshot.BrandName)}} {{encode(snapshot.ModelName)}}</td></tr>
            <tr><th>Model year</th><td>{{snapshot.ModelYear}}</td></tr>
            <tr><th>Trim</th><td>{{encode(snapshot.TrimName)}}</td></tr>
          </table>

          <h2>Price ({{encode(snapshot.Currency)}})</h2>
          <table class="totals">
            <tr><td>Base price</td><td class="num">{{money(snapshot.BasePrice)}}</td></tr>
            <tr><td>Additional</td><td class="num">{{money(snapshot.AdditionalPrice)}}</td></tr>
            <tr><td>Tax</td><td class="num">{{money(snapshot.Tax)}}</td></tr>
            <tr><th>Total</th><th class="num">{{money(snapshot.Total)}}</th></tr>
          </table>

          <h2>Verification</h2>
          <p class="muted">
            Price verified by {{encode(snapshot.PriceVerifiedBy)}} at
            {{snapshot.PriceVerifiedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}};
            created by {{encode(quotation.CreatedBy)}}.
          </p>
          {{(string.IsNullOrWhiteSpace(snapshot.Notes) ? string.Empty : $"<h2>Notes</h2><p>{encode(snapshot.Notes)}</p>")}}

          <h2>Integrity</h2>
          <p class="muted">Content SHA-256: <code>{{quotation.ContentSha256}}</code></p>
          <p class="muted">Snapshot digest verifies immutability; this document is printable. (PDF rendering pending.)</p>
        </body>
        </html>
        """;

        return Result.Success(html);
    }

    public async Task<Result<string>> ListLeadsCsvAsync(CancellationToken cancellationToken = default)
    {
        var leads = await dbContext.PurchaseRequests
            .AsNoTracking()
            .OrderByDescending(x => x.CreatedAt)
            .Take(1000)
            .ToListAsync(cancellationToken);

        var csv = new StringBuilder();
        csv.AppendLine("Id,VehicleId,CustomerName,CustomerEmail,CustomerPhone,Status,CreatedAt,Note");
        foreach (var lead in leads)
        {
            csv.AppendLine(string.Join(',', new[]
            {
                Csv(lead.Id.ToString()),
                Csv(lead.VehicleId),
                Csv(lead.CustomerName),
                Csv(lead.CustomerEmail),
                Csv(lead.CustomerPhone),
                Csv(lead.Status.ToString()),
                Csv(lead.CreatedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)),
                Csv(lead.Note),
            }));
        }

        return Result.Success(csv.ToString());
    }

    public async Task<Result<IReadOnlyList<CrmActivityDto>>> ListCrmActivitiesAsync(Guid purchaseRequestId, CancellationToken cancellationToken = default)
    {
        var items = await dbContext.CrmActivities
            .AsNoTracking()
            .Where(x => x.PurchaseRequestId == purchaseRequestId)
            .OrderBy(x => x.CreatedAt)
            .Take(500)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<CrmActivityDto>>(items.Select(x => new CrmActivityDto(
            x.Id, x.PurchaseRequestId, x.Type, x.Actor, x.Summary, x.CreatedAt)).ToList());
    }

    private void AddActivity(Guid purchaseRequestId, string type, string actor, string summary, DateTimeOffset now)
    {
        dbContext.CrmActivities.Add(CrmActivity.Create(
            Guid.CreateVersion7(),
            purchaseRequestId,
            type,
            actor.Trim(),
            summary.Length > 2000 ? summary[..2000] : summary,
            now));
    }

    private void AddOutbox(string type, object payload, DateTimeOffset now)
    {
        dbContext.OutboxMessages.Add(new OutboxMessage
        {
            Module = "commerce",
            Type = type,
            Payload = JsonSerializer.Serialize(payload, SerializerOptions),
            OccurredAt = now,
        });
    }

    private static PurchaseRequestDto ToDto(PurchaseRequest x) => new(
        x.Id,
        x.OwnerUserId,
        x.VehicleId,
        x.CustomerName,
        x.CustomerEmail,
        x.CustomerPhone,
        x.Note,
        x.Status.ToString(),
        x.CreatedAt,
        x.UpdatedAt);

    private static QuotationDto ToDto(Quotation x)
    {
        QuotationSnapshotDto snapshot;
        try
        {
            var parsed = JsonSerializer.Deserialize<QuotationSnapshot>(x.SnapshotJson, SerializerOptions);
            snapshot = parsed is null
                ? EmptySnapshot(x.CreatedAt)
                : new QuotationSnapshotDto(
                    parsed.VehicleId, parsed.BrandName, parsed.ModelName, parsed.ModelYear, parsed.TrimName,
                    parsed.Currency, parsed.BasePrice, parsed.AdditionalPrice, parsed.Tax, parsed.Total,
                    parsed.PriceVerifiedBy, parsed.PriceVerifiedAt, parsed.Notes);
        }
        catch (JsonException)
        {
            snapshot = EmptySnapshot(x.CreatedAt);
        }

        return new QuotationDto(
            x.Id,
            x.PurchaseRequestId,
            x.OwnerUserId,
            x.Reference,
            x.Status.ToString(),
            snapshot,
            x.ContentSha256,
            x.CreatedAt,
            x.ExpiresAt,
            x.RespondedAt,
            x.CreatedBy,
            x.RespondedBy);
    }

    private static QuotationSnapshotDto EmptySnapshot(DateTimeOffset createdAt) => new(
        string.Empty, string.Empty, string.Empty, 0, string.Empty, string.Empty, 0, 0, 0, 0, string.Empty, createdAt, string.Empty);

    private static bool IsValidMoney(decimal value) => value >= 0 && value <= 999_999_999_999m; // decimal cannot represent NaN/Inf

    private static string Trim(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }

    private static Error? CheckProhibited(params string[] values)
    {
        foreach (var value in values)
        {
            if (string.IsNullOrEmpty(value)) continue;
            if (CardLikeSequence.IsMatch(value))
            {
                return Error.Validation("purchase_request.card_data_rejected", "Card-like number sequences are not accepted.");
            }

            var secrets = CheckSecretsOnly(value);
            if (secrets is not null) return secrets;
        }

        return null;
    }

    private static Error? CheckSecretsOnly(string value)
    {
        if (string.IsNullOrEmpty(value)) return null;
        foreach (var marker in ProhibitedSecretMarkers)
        {
            if (value.Contains(marker, StringComparison.OrdinalIgnoreCase))
            {
                return Error.Validation("purchase_request.prohibited_content", "Card data and secrets are not accepted.");
            }
        }

        return null;
    }

    private static string Csv(string value)
    {
        // Spreadsheet formula injection protection; then RFC4180 quoting.
        var safe = value.Length > 0 && value[0] is '=' or '+' or '-' or '@' ? "'" + value : value;
        if (safe.Contains('"') || safe.Contains(',') || safe.Contains('\n') || safe.Contains('\r'))
        {
            return '"' + safe.Replace("\"", "\"\"") + '"';
        }

        return safe;
    }
}
