using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings.Events;

namespace Velora.Commerce.Domain.Listings;

/// <summary>
/// Commerce listing aggregate. It references a Catalog vehicle by opaque id and
/// owns the sale snapshot (price, media references, legal approval, status).
/// Per ADR-006 it never stores VIN or inventory data.
/// </summary>
public sealed class Listing : AggregateRoot<Guid>, IAuditable
{
    public const int MinimumImagesForActivation = 8;
    public const string SettlementCurrency = "USD";

    private readonly List<ListingImage> _images = [];

    private Listing()
    {
    }

    private Listing(Guid id, string reference, string vehicleId, ListingType type, string currency, DateTimeOffset now)
        : base(id)
    {
        Reference = reference;
        VehicleId = vehicleId;
        Type = type;
        Status = ListingStatus.Draft;
        Currency = currency;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string Reference { get; private set; } = string.Empty;

    public string VehicleId { get; private set; } = string.Empty;

    public ListingType Type { get; private set; }

    public ListingStatus Status { get; private set; }

    public string Currency { get; private set; } = SettlementCurrency;

    public bool Concept => Type == ListingType.Concept;

    public bool LegalApproved { get; private set; }

    public string? LegalApprovedBy { get; private set; }

    public DateTimeOffset? LegalApprovedAt { get; private set; }

    public string? Notes { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public ListingPrice? Price { get; private set; }

    public ListingPriceChange? PendingPriceChange { get; private set; }

    public IReadOnlyCollection<ListingImage> Images => _images.AsReadOnly();

    /// <summary>Comma-separated market codes (e.g. <c>US,EU</c>) persisted as a single column.</summary>
    public string MarketsCsv { get; private set; } = string.Empty;

    public IReadOnlyCollection<string> Markets =>
        MarketsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    public static Result<Listing> Create(
        string? vehicleId,
        ListingType type,
        string? currency,
        IEnumerable<string>? markets,
        IClock clock)
    {
        if (string.IsNullOrWhiteSpace(vehicleId))
        {
            return Result.Failure<Listing>(Error.Validation("listing.vehicle_required", "A listing requires a vehicle id."));
        }

        var normalizedCurrency = string.IsNullOrWhiteSpace(currency)
            ? SettlementCurrency
            : currency.Trim().ToUpperInvariant();

        if (normalizedCurrency.Length != 3)
        {
            return Result.Failure<Listing>(
                Error.Validation("listing.currency_invalid", "Currency must be a 3-letter ISO code."));
        }

        var now = clock.UtcNow;
        var listing = new Listing(
            Guid.CreateVersion7(),
            $"lst_{vehicleId.Trim()}",
            vehicleId.Trim(),
            type,
            normalizedCurrency,
            now);

        listing.SetMarkets(markets);
        listing.RaiseDomainEvent(new ListingCreated(listing.Id, listing.VehicleId, type, now));
        return Result.Success(listing);
    }

    public Result SetPrice(ListingPriceInput input, IClock clock)
    {
        if (Concept)
        {
            return Result.Failure(
                Error.Validation("listing.concept_no_price", "A concept listing cannot carry a sale price."));
        }

        Price = Price is null
            ? ListingPrice.Create(Id, input, clock)
            : Price.Update(input, clock);

        Touch(clock);
        RaiseDomainEvent(new ListingPriceChanged(
            Id,
            VehicleId,
            Price.Verified,
            Price.BasePrice,
            Price.MarketPrice,
            Price.EstimatedLandedPrice,
            clock.UtcNow));

        return Result.Success();
    }

    /// <summary>
    /// Stages a price proposal without touching <see cref="Price"/>. A second, distinct
    /// Finance/Admin caller must approve it before the listing price or price book changes.
    /// </summary>
    public Result RequestPriceChange(
        ListingPriceInput input,
        string? requestedBy,
        Guid? requestedByUserId,
        string? variant,
        IClock clock)
    {
        if (Concept)
        {
            return Result.Failure(
                Error.Validation("listing.concept_no_price", "A concept listing cannot carry a sale price."));
        }

        if (string.IsNullOrWhiteSpace(requestedBy))
        {
            return Result.Failure(
                Error.Validation("listing.price_change.requester_required", "A price change request requires a requester."));
        }

        ListingPrice proposed;
        try
        {
            proposed = ListingPrice.Create(Id, input, clock);
        }
        catch (DomainException exception)
        {
            return Result.Failure(Error.Validation(exception.Code, exception.Message));
        }

        if (PendingPriceChange is null)
        {
            PendingPriceChange = ListingPriceChange.Create(
                Id,
                proposed,
                requestedBy,
                requestedByUserId,
                variant,
                clock);
        }
        else
        {
            PendingPriceChange.Revise(proposed, requestedBy, requestedByUserId, variant, clock);
        }

        Touch(clock);
        RaiseDomainEvent(new ListingPriceChangeRequested(
            Id,
            VehicleId,
            PendingPriceChange.Id,
            PendingPriceChange.Revision,
            PendingPriceChange.RequestedBy,
            clock.UtcNow));
        return Result.Success();
    }

    public Result ApprovePriceChange(
        Guid changeId,
        int revision,
        string? approvedBy,
        Guid? approvedByUserId,
        IClock clock)
    {
        if (PendingPriceChange is null)
        {
            return Result.Failure(Error.Conflict(
                "listing.price_change.none",
                "No price change is awaiting approval."));
        }

        var pending = PendingPriceChange;
        if (pending.Id != changeId || pending.Revision != revision)
        {
            return Result.Failure(Error.Conflict(
                "listing.price_change.stale",
                "The pending price change was replaced or already resolved. Reload and review the current proposal."));
        }

        if (string.IsNullOrWhiteSpace(approvedBy))
        {
            return Result.Failure(Error.Validation(
                "listing.price_change.approver_required",
                "A price change approval requires an approver."));
        }

        var samePerson = pending.RequestedByUserId is not null && approvedByUserId is not null
            ? pending.RequestedByUserId == approvedByUserId
            : string.Equals(pending.RequestedBy, approvedBy.Trim(), StringComparison.OrdinalIgnoreCase);
        if (samePerson)
        {
            return Result.Failure(Error.Forbidden(
                "listing.price_change.two_person_required",
                "A price change must be approved by a different Finance or Admin user."));
        }

        Result applied;
        try
        {
            applied = SetPrice(pending.ToInput(), clock);
        }
        catch (DomainException exception)
        {
            return Result.Failure(Error.Validation(exception.Code, exception.Message));
        }

        if (applied.IsFailure)
        {
            return applied;
        }

        var changeIdValue = pending.Id;
        var requester = pending.RequestedBy;
        PendingPriceChange = null;
        Touch(clock);
        RaiseDomainEvent(new ListingPriceChangeApproved(
            Id,
            VehicleId,
            changeIdValue,
            requester,
            approvedBy.Trim(),
            clock.UtcNow));
        return Result.Success();
    }

    public Result RejectPriceChange(
        Guid changeId,
        int revision,
        string? rejectedBy,
        string? reason,
        IClock clock)
    {
        if (PendingPriceChange is null)
        {
            return Result.Failure(Error.Conflict(
                "listing.price_change.none",
                "No price change is awaiting review."));
        }

        var pending = PendingPriceChange;
        if (pending.Id != changeId || pending.Revision != revision)
        {
            return Result.Failure(Error.Conflict(
                "listing.price_change.stale",
                "The pending price change was replaced or already resolved. Reload and review the current proposal."));
        }

        if (string.IsNullOrWhiteSpace(rejectedBy))
        {
            return Result.Failure(Error.Validation(
                "listing.price_change.reviewer_required",
                "A price change rejection requires a reviewer."));
        }

        var changeIdValue = pending.Id;
        var requester = pending.RequestedBy;
        PendingPriceChange = null;
        Touch(clock);
        RaiseDomainEvent(new ListingPriceChangeRejected(
            Id,
            VehicleId,
            changeIdValue,
            requester,
            rejectedBy.Trim(),
            string.IsNullOrWhiteSpace(reason) ? null : reason.Trim(),
            clock.UtcNow));
        return Result.Success();
    }

    public Result ReplaceImages(IEnumerable<ListingImageInput> images, IClock clock)
    {
        _images.Clear();
        foreach (var image in images)
        {
            _images.Add(ListingImage.Create(
                image.File,
                image.OriginalName,
                image.Angle,
                image.Source,
                image.License,
                image.Verified,
                image.VerifiedBy));
        }

        Touch(clock);
        return Result.Success();
    }

    public Result ApproveLegal(string? approvedBy, IClock clock)
    {
        if (string.IsNullOrWhiteSpace(approvedBy))
        {
            return Result.Failure(
                Error.Validation("listing.legal.approver_required", "A legal approval requires an approver."));
        }

        if (Concept)
        {
            return Result.Failure(
                Error.Validation("listing.concept_no_legal", "A concept listing is not offered for sale."));
        }

        LegalApproved = true;
        LegalApprovedBy = approvedBy.Trim();
        LegalApprovedAt = clock.UtcNow;
        Touch(clock);
        RaiseDomainEvent(new ListingLegalApproved(Id, VehicleId, LegalApprovedBy, clock.UtcNow));
        return Result.Success();
    }

    public ActivationCheck CheckActivation(bool databaseApplied)
    {
        var reasons = new List<string>();

        if (Concept)
        {
            reasons.Add("concept listing is not sellable");
        }

        if (!string.Equals(Currency, SettlementCurrency, StringComparison.OrdinalIgnoreCase))
        {
            reasons.Add($"settlement currency must be {SettlementCurrency}");
        }

        if (Price is null)
        {
            reasons.Add("price missing");
        }
        else
        {
            if (!Price.IsComplete)
            {
                reasons.Add("base, market and estimated landed prices are required");
            }

            if (!Price.Verified)
            {
                reasons.Add("price is not verified (source, date and verifier required)");
            }

            if (!Price.Sellable)
            {
                reasons.Add("price is not marked sellable");
            }
        }

        if (_images.Count < MinimumImagesForActivation)
        {
            reasons.Add($"at least {MinimumImagesForActivation} images are required (found {_images.Count})");
        }

        if (_images.Any(image => !image.Verified))
        {
            reasons.Add("every image must be human-verified");
        }

        if (!LegalApproved)
        {
            reasons.Add("legal approval missing");
        }

        if (!databaseApplied)
        {
            reasons.Add("database apply marker missing");
        }

        return new ActivationCheck(reasons.Count == 0, reasons);
    }

    public Result Activate(bool databaseApplied, IClock clock)
    {
        var check = CheckActivation(databaseApplied);
        if (!check.CanActivate)
        {
            return Result.Failure(Error.Conflict(
                "listing.not_ready",
                $"The listing cannot be activated: {string.Join("; ", check.Reasons)}."));
        }

        if (Status == ListingStatus.Active)
        {
            return Result.Success();
        }

        Status = ListingStatus.Active;
        Touch(clock);
        RaiseDomainEvent(new ListingActivated(Id, VehicleId, clock.UtcNow));
        return Result.Success();
    }

    /// <summary>
    /// Publishes a listing as a public, reference-only offering. Unlike
    /// <see cref="Activate"/> this makes no claim of a verified sale: it only requires a
    /// non-concept listing in the settlement currency that carries a price. The price
    /// stays unverified (the storefront must label it as a reference) and the listing is
    /// never sellable, so the sale-activation gates remain the only path to
    /// <see cref="ListingStatus.Active"/>.
    /// </summary>
    public Result PublishAsReference(IClock clock)
    {
        if (Concept)
        {
            return Result.Failure(
                Error.Validation("listing.concept_not_reference", "A concept listing is not published for reference."));
        }

        if (!string.Equals(Currency, SettlementCurrency, StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure(
                Error.Validation("listing.currency_invalid", $"The settlement currency must be {SettlementCurrency}."));
        }

        if (Price is null || Price.BasePrice is null)
        {
            return Result.Failure(
                Error.Validation("listing.price_required", "A reference listing requires a base price."));
        }

        if (Status is ListingStatus.Active or ListingStatus.Reference)
        {
            return Result.Success();
        }

        Status = ListingStatus.Reference;
        Touch(clock);
        RaiseDomainEvent(new ListingPublishedAsReference(Id, VehicleId, clock.UtcNow));
        return Result.Success();
    }

    public Result Pause(IClock clock)
    {
        if (Status != ListingStatus.Active)
        {
            return Result.Failure(
                Error.Conflict("listing.not_active", "Only an active listing can be paused."));
        }

        Status = ListingStatus.Paused;
        Touch(clock);
        return Result.Success();
    }

    public Result Archive(IClock clock)
    {
        Status = ListingStatus.Archived;
        Touch(clock);
        return Result.Success();
    }

    public Result SetNotes(string? notes, IClock clock)
    {
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        Touch(clock);
        return Result.Success();
    }

    private void SetMarkets(IEnumerable<string>? markets)
    {
        var normalized = new List<string>();
        foreach (var market in markets ?? [])
        {
            var code = market?.Trim().ToUpperInvariant();
            if (!string.IsNullOrWhiteSpace(code) && !normalized.Contains(code))
            {
                normalized.Add(code);
            }
        }

        MarketsCsv = string.Join(',', normalized);
    }

    private void Touch(IClock clock) => UpdatedAt = clock.UtcNow;
}

/// <summary>Result of evaluating every activation gate.</summary>
public sealed record ActivationCheck(bool CanActivate, IReadOnlyList<string> Reasons);

/// <summary>Input used when attaching a media reference to a listing.</summary>
public sealed record ListingImageInput(
    string? File,
    string? OriginalName,
    string? Angle,
    string? Source,
    string? License,
    bool Verified = false,
    string? VerifiedBy = null);
