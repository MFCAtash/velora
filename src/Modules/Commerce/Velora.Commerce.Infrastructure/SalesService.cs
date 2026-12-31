using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Contracts;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.Sales;
using Velora.Commerce.Contracts.Events;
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
        if (IsConceptVehicle(vehicleId, vehicle))
        {
            return Result.Failure<PurchaseRequestDto>(Error.Conflict("purchase_request.concept_not_sellable", "Concept vehicles are never sellable."));
        }

        var id = Guid.CreateVersion7();
        var now = clock.UtcNow;
        var request = PurchaseRequest.Create(id, ownerUserId, vehicleId, customerName, customerEmail, customerPhone, note, now);

        dbContext.PurchaseRequests.Add(request);
        AddActivity(id, "Received", ownerUserId?.ToString() ?? "customer", "Purchase request received.", now);
        AddOutbox(new PurchaseRequestCreated { PurchaseRequestId = id, VehicleId = vehicleId, OwnerUserId = ownerUserId, OccurredAt = now });

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(request));
    }

    public async Task<Result<IReadOnlyList<PurchaseRequestDto>>> ListLeadsAsync(SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        var items = await ApplyLeadScope(dbContext.PurchaseRequests.AsNoTracking(), scope)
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
        SalesActorScope scope,
        CancellationToken cancellationToken = default)
    {
        if (input is null) return Result.Failure<QuotationDto>(Error.Validation("quotation.required", "Request body required."));

        var purchaseRequest = await dbContext.PurchaseRequests.FirstOrDefaultAsync(x => x.Id == purchaseRequestId, cancellationToken);
        if (purchaseRequest is null || !scope.AllowsAssignment(purchaseRequest.AssignedTo))
        {
            return Result.Failure<QuotationDto>(Error.NotFound("purchase_request.not_found", "The purchase request was not found."));
        }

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
        if (IsConceptVehicle(purchaseRequest.VehicleId, vehicle))
        {
            return Result.Failure<QuotationDto>(Error.Conflict("purchase_request.concept_not_sellable", "Concept vehicles are never sellable."));
        }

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

        var transition = purchaseRequest.Transition(PurchaseRequestStatus.Quoted, now); // allowed from Received/Contacted; terminal states are not reopened
        if (transition.IsFailure)
        {
            return Result.Failure<QuotationDto>(transition.Error);
        }

        dbContext.Quotations.Add(quotation);
        AddActivity(purchaseRequest.Id, "QuotationSent", actor, $"Quotation {reference} sent; sha256={contentSha256}", now);
        AddOutbox(new QuotationSent { QuotationId = id, PurchaseRequestId = purchaseRequestId, Reference = reference, ContentSha256 = contentSha256, OccurredAt = now });

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<QuotationDto>> GetQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        SalesActorScope scope,
        CancellationToken cancellationToken = default)
    {
        var quotation = await dbContext.Quotations.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null) return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));

        if (!isStaff && quotation.OwnerUserId != actorUserId)
        {
            // No existence leak; anti-IDOR.
            return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        if (isStaff && !await StaffCanAccessQuotationAsync(quotation, scope, cancellationToken))
        {
            return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<IReadOnlyList<QuotationDto>>> ListQuotationsAsync(SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        var query = dbContext.Quotations.AsNoTracking();
        if (scope.RestrictedToAssigned)
        {
            var candidates = scope.AssignedToLikePatterns();
            if (candidates.Length == 0) return Result.Success<IReadOnlyList<QuotationDto>>([]);
            var primary = candidates[0];
            var secondary = candidates.Length > 1 ? candidates[1] : null;
            query = query.Where(q => dbContext.PurchaseRequests.Any(p =>
                p.Id == q.PurchaseRequestId
                && p.AssignedTo != null
                && (EF.Functions.ILike(p.AssignedTo, primary, "\\")
                    || (secondary != null && EF.Functions.ILike(p.AssignedTo, secondary, "\\")))));
        }

        var items = await query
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
        SalesActorScope scope,
        CancellationToken cancellationToken = default)
    {
        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null
            || (!isStaff && quotation.OwnerUserId != actorUserId)
            || (isStaff && !await StaffCanAccessQuotationAsync(quotation, scope, cancellationToken)))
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
        AddOutbox(new QuotationAccepted { QuotationId = id, PurchaseRequestId = quotation.PurchaseRequestId, Reference = quotation.Reference, ContentSha256 = quotation.ContentSha256, OccurredAt = now });

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<QuotationDto>> RejectQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        string respondedBy,
        SalesActorScope scope,
        CancellationToken cancellationToken = default)
    {
        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null
            || (!isStaff && quotation.OwnerUserId != actorUserId)
            || (isStaff && !await StaffCanAccessQuotationAsync(quotation, scope, cancellationToken)))
        {
            return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        var now = clock.UtcNow;
        var result = quotation.Reject(respondedBy, now);
        if (result.IsFailure) return Result.Failure<QuotationDto>(result.Error);

        AddActivity(quotation.PurchaseRequestId, "QuotationRejected", respondedBy, $"Quotation {quotation.Reference} rejected.", now);
        AddOutbox(new QuotationRejected { QuotationId = id, PurchaseRequestId = quotation.PurchaseRequestId, Reference = quotation.Reference, OccurredAt = now });

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(quotation));
    }

    public async Task<Result<string>> RenderQuotationDocumentHtmlAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        SalesActorScope scope,
        CancellationToken cancellationToken = default)
    {
        var quotation = await FindQuotationForActorAsync(id, actorUserId, isStaff, scope, cancellationToken);
        if (quotation is null) return Result.Failure<string>(Error.NotFound("quotation.not_found", "The quotation was not found."));

        var snapshot = JsonSerializer.Deserialize<QuotationSnapshot>(quotation.SnapshotJson, SerializerOptions)
            ?? new QuotationSnapshot(string.Empty, string.Empty, string.Empty, 0, string.Empty, string.Empty, 0, 0, 0, 0, string.Empty, quotation.CreatedAt, string.Empty);

        string money(decimal value) => value.ToString("N2", CultureInfo.InvariantCulture);
        string encode(string value) => System.Net.WebUtility.HtmlEncode(value);

        var financeSection = string.Empty;
        if (quotation.FinanceConfirmedAt is { } financeConfirmedAt)
        {
            var proofUrlPart = string.IsNullOrWhiteSpace(quotation.FinanceProofUrl)
                ? string.Empty
                : $"<p class=\"muted\">Proof: <a href=\"{encode(quotation.FinanceProofUrl)}\" rel=\"noreferrer noopener\">external proof</a></p>";
            var proofAssetPart = string.IsNullOrWhiteSpace(quotation.FinanceProofAssetId)
                ? string.Empty
                : $"<p class=\"muted\">Proof asset id: {encode(quotation.FinanceProofAssetId)}</p>";
            financeSection = $"""
            <h2>Finance confirmation</h2>
            <p class="muted">
              Finance confirmed by {encode(quotation.FinanceConfirmedBy ?? string.Empty)} at
              {financeConfirmedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)};
              bank transfer reference {encode(quotation.BankTransferReference ?? string.Empty)};
              amount {money(quotation.FinanceConfirmedAmount ?? 0m)} {encode(quotation.FinanceConfirmedCurrency ?? string.Empty)}.
            </p>
            <p class="muted">
              Paid at {(quotation.FinancePaidAt?.UtcDateTime.ToString("u", CultureInfo.InvariantCulture) ?? "-")};
              bank {encode(quotation.FinanceBankName ?? "-")}; sender {encode(quotation.FinanceSenderName ?? "-")}.
            </p>
            {proofUrlPart}
            {proofAssetPart}
            """;
        }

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

          {{financeSection}}

          <h2>Integrity</h2>
          <p class="muted">Content SHA-256: <code>{{quotation.ContentSha256}}</code></p>
          <p class="muted">Snapshot digest verifies immutability; this document is printable and available as PDF.</p>
        </body>
        </html>
        """;

        return Result.Success(html);
    }

    public async Task<Result<byte[]>> RenderQuotationDocumentPdfAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        SalesActorScope scope,
        CancellationToken cancellationToken = default)
    {
        var quotation = await FindQuotationForActorAsync(id, actorUserId, isStaff, scope, cancellationToken);
        if (quotation is null) return Result.Failure<byte[]>(Error.NotFound("quotation.not_found", "The quotation was not found."));

        var snapshot = JsonSerializer.Deserialize<QuotationSnapshot>(quotation.SnapshotJson, SerializerOptions)
            ?? new QuotationSnapshot(string.Empty, string.Empty, string.Empty, 0, string.Empty, string.Empty, 0, 0, 0, 0, string.Empty, quotation.CreatedAt, string.Empty);

        var lines = new List<string>
        {
            $"VELORA - Quotation {quotation.Reference}",
            $"Status: {quotation.Status}",
            $"Created: {quotation.CreatedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}",
            $"Expires: {quotation.ExpiresAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}",
            string.Empty,
            $"Vehicle: {snapshot.BrandName} {snapshot.ModelName} {snapshot.ModelYear} {snapshot.TrimName}".Trim(),
            $"Vehicle id: {snapshot.VehicleId}",
            string.Empty,
            $"Price ({snapshot.Currency})",
            $"Base price: {snapshot.BasePrice.ToString("N2", CultureInfo.InvariantCulture)}",
            $"Additional: {snapshot.AdditionalPrice.ToString("N2", CultureInfo.InvariantCulture)}",
            $"Tax: {snapshot.Tax.ToString("N2", CultureInfo.InvariantCulture)}",
            $"Total: {snapshot.Total.ToString("N2", CultureInfo.InvariantCulture)}",
            string.Empty,
            $"Price verified by {snapshot.PriceVerifiedBy} at {snapshot.PriceVerifiedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}",
            $"Created by {quotation.CreatedBy}",
            $"Content SHA-256: {quotation.ContentSha256}",
        };

        if (!string.IsNullOrWhiteSpace(snapshot.Notes))
        {
            lines.Add(string.Empty);
            lines.Add($"Notes: {snapshot.Notes}");
        }

        if (quotation.FinanceConfirmedAt is { } financeConfirmedAt)
        {
            lines.Add(string.Empty);
            lines.Add("Finance confirmation");
            lines.Add($"Finance confirmed by {quotation.FinanceConfirmedBy} at {financeConfirmedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}");
            lines.Add($"Bank transfer reference: {quotation.BankTransferReference}");
            lines.Add($"Confirmed amount: {(quotation.FinanceConfirmedAmount ?? 0m).ToString("N2", CultureInfo.InvariantCulture)} {quotation.FinanceConfirmedCurrency}");
            if (quotation.FinancePaidAt is { } paidAt)
            {
                lines.Add($"Paid at: {paidAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)}");
            }

            if (!string.IsNullOrWhiteSpace(quotation.FinanceBankName)) lines.Add($"Bank: {quotation.FinanceBankName}");
            if (!string.IsNullOrWhiteSpace(quotation.FinanceSenderName)) lines.Add($"Sender: {quotation.FinanceSenderName}");
            if (!string.IsNullOrWhiteSpace(quotation.FinanceProofUrl)) lines.Add($"Proof: {quotation.FinanceProofUrl}");
            if (!string.IsNullOrWhiteSpace(quotation.FinanceProofAssetId)) lines.Add($"Proof asset id: {quotation.FinanceProofAssetId}");
            if (!string.IsNullOrWhiteSpace(quotation.FinanceNotes)) lines.Add($"Finance notes: {quotation.FinanceNotes}");
        }

        var pdf = SalesDocumentPdf.Render(lines);
        return Result.Success(pdf);
    }

    private async Task<Quotation?> FindQuotationForActorAsync(Guid id, Guid? actorUserId, bool isStaff, SalesActorScope scope, CancellationToken cancellationToken)
    {
        var quotation = await dbContext.Quotations.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null || (!isStaff && quotation.OwnerUserId != actorUserId))
        {
            // No existence leak; anti-IDOR.
            return null;
        }

        if (isStaff && !await StaffCanAccessQuotationAsync(quotation, scope, cancellationToken))
        {
            return null;
        }

        return quotation;
    }

    private async Task<bool> StaffCanAccessQuotationAsync(Quotation quotation, SalesActorScope scope, CancellationToken cancellationToken)
    {
        if (!scope.RestrictedToAssigned) return true;
        var assignedTo = await dbContext.PurchaseRequests.AsNoTracking()
            .Where(p => p.Id == quotation.PurchaseRequestId)
            .Select(p => p.AssignedTo)
            .FirstOrDefaultAsync(cancellationToken);
        return scope.AllowsAssignment(assignedTo);
    }

    private static IQueryable<PurchaseRequest> ApplyLeadScope(IQueryable<PurchaseRequest> query, SalesActorScope scope)
    {
        if (!scope.RestrictedToAssigned) return query;
        var candidates = scope.AssignedToLikePatterns();
        if (candidates.Length == 0) return query.Where(_ => false);
        var primary = candidates[0];
        var secondary = candidates.Length > 1 ? candidates[1] : null;
        return query.Where(p => p.AssignedTo != null
            && (EF.Functions.ILike(p.AssignedTo, primary, "\\")
                || (secondary != null && EF.Functions.ILike(p.AssignedTo, secondary, "\\"))));
    }

    public async Task<Result<string>> ListLeadsCsvAsync(SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        var leads = await ApplyLeadScope(dbContext.PurchaseRequests.AsNoTracking(), scope)
            .OrderByDescending(x => x.CreatedAt)
            .Take(1001)
            .ToListAsync(cancellationToken);

        var truncated = leads.Count > 1000;
        if (truncated) leads.RemoveAt(leads.Count - 1);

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

        if (truncated)
        {
            csv.AppendLine("#TRUNCATED,export limited to the 1000 most recent leads");
        }

        return Result.Success(csv.ToString());
    }

    public async Task<Result<string>> ListFinanceConfirmationsCsvAsync(CancellationToken cancellationToken = default)
    {
        var quotations = await dbContext.Quotations
            .AsNoTracking()
            .Where(q => q.FinanceConfirmedAt != null)
            .OrderByDescending(q => q.FinanceConfirmedAt)
            .Take(1001)
            .ToListAsync(cancellationToken);

        var truncated = quotations.Count > 1000;
        if (truncated) quotations.RemoveAt(quotations.Count - 1);

        var purchaseRequestIds = quotations.Select(q => q.PurchaseRequestId).ToList();
        var purchaseRequests = await dbContext.PurchaseRequests
            .AsNoTracking()
            .Where(p => purchaseRequestIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, cancellationToken);

        var csv = new StringBuilder();
        csv.AppendLine(string.Join(',', new[]
        {
            "QuotationReference", "PurchaseRequestId", "CustomerName", "CustomerEmail", "CustomerPhone", "VehicleId",
            "Amount", "Currency", "BankTransferReference", "ProofLink", "ProofAssetId", "BankName", "SenderName",
            "PaidAt", "VerifiedBy", "ConfirmedAt", "Notes", "ContentSha256",
        }.Select(Csv)));

        foreach (var quotation in quotations)
        {
            purchaseRequests.TryGetValue(quotation.PurchaseRequestId, out var purchaseRequest);
            var proofLink = quotation.FinanceProofUrl ?? string.Empty;
            var proofAssetId = quotation.FinanceProofAssetId ?? string.Empty;
            csv.AppendLine(string.Join(',', new[]
            {
                Csv(quotation.Reference),
                Csv(quotation.PurchaseRequestId.ToString()),
                Csv(purchaseRequest?.CustomerName ?? string.Empty),
                Csv(purchaseRequest?.CustomerEmail ?? string.Empty),
                Csv(purchaseRequest?.CustomerPhone ?? string.Empty),
                Csv(purchaseRequest?.VehicleId ?? string.Empty),
                Csv((quotation.FinanceConfirmedAmount ?? 0m).ToString(CultureInfo.InvariantCulture)),
                Csv(quotation.FinanceConfirmedCurrency ?? string.Empty),
                Csv(quotation.BankTransferReference ?? string.Empty),
                Csv(proofLink),
                Csv(proofAssetId),
                Csv(quotation.FinanceBankName ?? string.Empty),
                Csv(quotation.FinanceSenderName ?? string.Empty),
                Csv(quotation.FinancePaidAt?.UtcDateTime.ToString("u", CultureInfo.InvariantCulture) ?? string.Empty),
                Csv(quotation.FinanceConfirmedBy ?? string.Empty),
                Csv(quotation.FinanceConfirmedAt?.UtcDateTime.ToString("u", CultureInfo.InvariantCulture) ?? string.Empty),
                Csv(quotation.FinanceNotes ?? string.Empty),
                Csv(quotation.ContentSha256),
            }));
        }

        if (truncated)
        {
            csv.AppendLine("#TRUNCATED,export limited to the 1000 most recent finance confirmations");
        }

        return Result.Success(csv.ToString());
    }

    public async Task<Result<IReadOnlyList<CrmActivityDto>>> ListCrmActivitiesAsync(Guid purchaseRequestId, SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        if (scope.RestrictedToAssigned)
        {
            var assignedTo = await dbContext.PurchaseRequests.AsNoTracking()
                .Where(p => p.Id == purchaseRequestId)
                .Select(p => p.AssignedTo)
                .FirstOrDefaultAsync(cancellationToken);
            if (!scope.AllowsAssignment(assignedTo))
            {
                return Result.Failure<IReadOnlyList<CrmActivityDto>>(Error.NotFound("purchase_request.not_found", "The purchase request was not found."));
            }
        }

        var items = await dbContext.CrmActivities
            .AsNoTracking()
            .Where(x => x.PurchaseRequestId == purchaseRequestId)
            .OrderBy(x => x.CreatedAt)
            .Take(500)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<CrmActivityDto>>(items.Select(x => new CrmActivityDto(
            x.Id, x.PurchaseRequestId, x.Type, x.Actor, x.Summary, x.CreatedAt)).ToList());
    }

    public async Task<Result<PurchaseRequestDto>> MarkContactedAsync(Guid id, string actor, SalesActorScope scope, CancellationToken cancellationToken = default) =>
        await TransitionLeadAsync(id, actor, "Contacted", null, p => p.MarkContacted(clock.UtcNow), scope, cancellationToken);

    public async Task<Result<PurchaseRequestDto>> MarkLostAsync(Guid id, string actor, string? reason, SalesActorScope scope, CancellationToken cancellationToken = default) =>
        await TransitionLeadAsync(id, actor, "Lost", reason, p => p.MarkLost(reason, clock.UtcNow), scope, cancellationToken);

    public async Task<Result<PurchaseRequestDto>> MarkClosedAsync(Guid id, string actor, SalesActorScope scope, CancellationToken cancellationToken = default) =>
        await TransitionLeadAsync(id, actor, "Closed", null, p => p.MarkClosed(clock.UtcNow), scope, cancellationToken);

    public async Task<Result<PurchaseRequestDto>> AssignLeadAsync(Guid id, string actor, string assignedTo, SalesActorScope scope, CancellationToken cancellationToken = default) =>
        await TransitionLeadAsync(id, actor, "Assigned", assignedTo, p => p.Assign(assignedTo, clock.UtcNow), scope, cancellationToken);

    public async Task<Result<PurchaseRequestDto>> ScheduleFollowUpAsync(Guid id, string actor, DateTimeOffset followUpAt, SalesActorScope scope, CancellationToken cancellationToken = default) =>
        await TransitionLeadAsync(id, actor, "FollowUpScheduled", followUpAt.ToString("u", CultureInfo.InvariantCulture), p => p.ScheduleFollowUp(followUpAt, clock.UtcNow), scope, cancellationToken);

    private async Task<Result<PurchaseRequestDto>> TransitionLeadAsync(
        Guid id,
        string actor,
        string activityType,
        string? summary,
        Func<PurchaseRequest, Result> transition,
        SalesActorScope scope,
        CancellationToken cancellationToken)
    {
        var purchaseRequest = await dbContext.PurchaseRequests.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (purchaseRequest is null || !scope.AllowsAssignment(purchaseRequest.AssignedTo))
        {
            return Result.Failure<PurchaseRequestDto>(Error.NotFound("purchase_request.not_found", "The purchase request was not found."));
        }

        var result = transition(purchaseRequest);
        if (result.IsFailure) return Result.Failure<PurchaseRequestDto>(result.Error);

        var now = clock.UtcNow;
        AddActivity(
            id,
            activityType,
            string.IsNullOrWhiteSpace(actor) ? "staff" : actor.Trim(),
            string.IsNullOrWhiteSpace(summary) ? activityType : summary.Trim(),
            now);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(purchaseRequest));
    }

    public async Task<Result<QuotationDto>> ConfirmFinanceAsync(
        Guid id,
        ConfirmFinanceInput input,
        string confirmedBy,
        Guid? confirmedByUserId,
        CancellationToken cancellationToken = default)
    {
        if (input is null) return Result.Failure<QuotationDto>(Error.Validation("quotation.finance_required", "Request body required."));

        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (quotation is null) return Result.Failure<QuotationDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));

        var bankTransferReference = Trim(input.BankTransferReference, 200);
        var prohibited = CheckProhibited(
            bankTransferReference,
            Trim(input.BankName, 200),
            Trim(input.SenderName, 200),
            Trim(input.Notes, 2000),
            Trim(input.ProofAssetId, 200),
            Trim(input.ProofUrl, 2048));
        if (prohibited is not null) return Result.Failure<QuotationDto>(prohibited);

        if (!IsValidMoney(input.Amount) || input.Amount <= 0m)
        {
            return Result.Failure<QuotationDto>(Error.Validation("quotation.finance_amount_invalid", "Confirmed amount must be a finite positive amount."));
        }

        var currency = (input.Currency ?? string.Empty).Trim().ToUpperInvariant();
        if (currency.Length != 3 || !currency.All(char.IsLetter))
        {
            return Result.Failure<QuotationDto>(Error.Validation("quotation.finance_currency_invalid", "Currency must be a 3-letter ISO code."));
        }

        var snapshot = JsonSerializer.Deserialize<QuotationSnapshot>(quotation.SnapshotJson, SerializerOptions)
            ?? new QuotationSnapshot(string.Empty, string.Empty, string.Empty, 0, string.Empty, string.Empty, 0, 0, 0, 0, string.Empty, quotation.CreatedAt, string.Empty);

        if (input.Amount != snapshot.Total)
        {
            return Result.Failure<QuotationDto>(Error.Validation("quotation.finance_amount_mismatch", "Confirmed amount must equal the immutable quotation total."));
        }

        if (!string.Equals(currency, snapshot.Currency.Trim().ToUpperInvariant(), StringComparison.Ordinal))
        {
            return Result.Failure<QuotationDto>(Error.Validation("quotation.finance_currency_mismatch", "Confirmed currency must equal the immutable quotation currency."));
        }

        var vehicleId = snapshot.VehicleId;
        var vehicle = await vehicleInfoLookup.GetAsync(vehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<QuotationDto>(Error.NotFound("vehicle.not_found", "The quoted vehicle was not found."));
        }

        if (IsConceptVehicle(vehicleId, vehicle))
        {
            return Result.Failure<QuotationDto>(Error.Conflict("purchase_request.concept_not_sellable", "Concept vehicles are never sellable."));
        }

        if (bankTransferReference.Length == 0)
        {
            return Result.Failure<QuotationDto>(Error.Validation("quotation.bank_transfer_required", "Bank transfer reference is required."));
        }

        if (await dbContext.Quotations.AsNoTracking().AnyAsync(
                q => q.Id != id && q.BankTransferReference == bankTransferReference,
                cancellationToken))
        {
            return Result.Failure<QuotationDto>(Error.Conflict("quotation.finance_duplicate_reference", "This bank transfer reference was already used."));
        }

        var now = clock.UtcNow;
        var details = new FinanceConfirmationDetails(
            bankTransferReference,
            input.Amount,
            currency,
            input.PaidAt,
            Trim(input.ProofAssetId, 200),
            Trim(input.ProofUrl, 2048),
            Trim(input.BankName, 200),
            Trim(input.SenderName, 200),
            Trim(input.Notes, 2000));

        var result = quotation.ConfirmFinance(details, confirmedBy.Trim(), confirmedByUserId, now);
        if (result.IsFailure) return Result.Failure<QuotationDto>(result.Error);

        var actor = confirmedBy.Trim();
        AddActivity(
            quotation.PurchaseRequestId,
            "FinanceConfirmed",
            actor,
            $"Quotation {quotation.Reference}; bankTransferReference={bankTransferReference}; amount={input.Amount.ToString(CultureInfo.InvariantCulture)}; currency={currency}; sha256={quotation.ContentSha256}",
            now);
        AddOutbox(new FinanceConfirmed
        {
            OccurredAt = now,
            QuotationId = id,
            PurchaseRequestId = quotation.PurchaseRequestId,
            Reference = quotation.Reference,
            ContentSha256 = quotation.ContentSha256,
            Amount = input.Amount,
            Currency = currency,
        });

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            dbContext.ChangeTracker.Clear();
            return Result.Failure<QuotationDto>(Error.Conflict(
                "quotation.concurrent_update",
                "The quotation changed concurrently; reload and retry."));
        }
        catch (DbUpdateException)
        {
            // Concurrent confirmations with the same bank transfer reference race on
            // ux_quotations_bank_transfer_reference; map the loser to a clean 409.
            dbContext.ChangeTracker.Clear();
            return Result.Failure<QuotationDto>(Error.Conflict(
                "quotation.finance_duplicate_reference",
                "This bank transfer reference was already used or the quotation changed concurrently."));
        }

        return Result.Success(ToDto(quotation));
    }

    private static bool IsConceptVehicle(string vehicleId, VehicleInfo? vehicle) =>
        vehicle?.IsConcept == true
        || vehicleId.Contains("concept", StringComparison.OrdinalIgnoreCase)
        || vehicleId.Contains("type-00", StringComparison.OrdinalIgnoreCase);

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

    private void AddOutbox<TEvent>(TEvent integrationEvent)
        where TEvent : IntegrationEvent
    {
        dbContext.OutboxMessages.Add(new OutboxMessage
        {
            Id = integrationEvent.EventId,
            Module = "commerce",
            Type = integrationEvent.EventName,
            Payload = OutboxJson.Serialize(integrationEvent),
            OccurredAt = integrationEvent.OccurredAt,
            CorrelationId = integrationEvent.CorrelationId,
            CausationId = integrationEvent.CausationId,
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
        x.UpdatedAt,
        x.AssignedTo,
        x.FollowUpAt,
        x.LostReason);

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
            x.RespondedBy,
            x.FinanceConfirmedAt,
            x.FinanceConfirmedBy,
            x.FinanceConfirmedByUserId,
            x.BankTransferReference,
            x.FinanceConfirmedAmount,
            x.FinanceConfirmedCurrency,
            x.FinanceProofAssetId,
            x.FinanceProofUrl,
            x.FinanceBankName,
            x.FinanceSenderName,
            x.FinancePaidAt,
            x.FinanceNotes);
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
        // Spreadsheet formula injection protection (including leading whitespace/control chars
        // that spreadsheets trim before evaluating a formula); then RFC4180 quoting.
        var trimmed = value.TrimStart();
        var dangerous = (value.Length > 0 && value[0] is '=' or '+' or '-' or '@' or '\t' or '\r' or '\n')
            || (trimmed.Length > 0 && trimmed[0] is '=' or '+' or '-' or '@');
        var safe = dangerous ? "'" + value : value;
        if (safe.Contains('"') || safe.Contains(',') || safe.Contains('\n') || safe.Contains('\r'))
        {
            return '"' + safe.Replace("\"", "\"\"") + '"';
        }

        return safe;
    }
}
