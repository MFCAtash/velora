using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles.Events;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>
/// Vehicle reference-data aggregate (ADR-006).
///
/// The catalog owns brand/model/trim identity, reference specs, provenance and
/// media references ONLY. It deliberately has NO price, NO listing and NO VIN:
/// pricing/listing live in Commerce, physical stock/VIN live in Inventory.
///
/// <see cref="Id"/> is the stable <c>vehicle_id</c> slug from the source data
/// (e.g. <c>bmw-m5-g90-2026</c>); it is the idempotent upsert key.
/// </summary>
public sealed class Vehicle : AggregateRoot<string>
{
    public const int VehicleIdMaxLength = 120;

    private readonly List<VehicleMedia> _media = [];

    private Vehicle()
    {
    }

    private Vehicle(string id, DateTimeOffset now) : base(id)
    {
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string BrandSlug { get; private set; } = string.Empty;

    public string BrandName { get; private set; } = string.Empty;

    public string ModelSlug { get; private set; } = string.Empty;

    public string ModelName { get; private set; } = string.Empty;

    public string? Generation { get; private set; }

    public int? GenerationYearFrom { get; private set; }

    public string? TrimSlug { get; private set; }

    public string? TrimName { get; private set; }

    /// <summary>
    /// Normalized taxonomy link (B-01). Nullable until B-05 enforces NOT NULL; the flat
    /// brand/model/generation/trim/year columns remain as a denormalized projection.
    /// </summary>
    public Guid? TrimYearId { get; private set; }

    public int ModelYear { get; private set; }

    public string BodyType { get; private set; } = string.Empty;

    public string FuelType { get; private set; } = string.Empty;

    public string Transmission { get; private set; } = string.Empty;

    public string Drivetrain { get; private set; } = string.Empty;

    public string? EngineDescription { get; private set; }

    public int? EngineDisplacementCc { get; private set; }

    // Reference-only scalar performance for cards/filters (full data in SpecsJson).
    public int? PowerHp { get; private set; }

    public int? TorqueNm { get; private set; }

    public decimal? Acceleration0To100S { get; private set; }

    public int? TopSpeedKph { get; private set; }

    /// <summary>Availability is reference data, NOT inventory. Defaults to OnRequest.</summary>
    public string AvailabilityStatus { get; private set; } = "OnRequest";

    public string? Location { get; private set; }

    /// <summary>Full original <c>vehicle</c> object (schema-valid JSON). No price/VIN added.</summary>
    public string SpecsJson { get; private set; } = "{}";

    /// <summary>Provenance block (verification status, source, notes).</summary>
    public string ProvenanceJson { get; private set; } = "{}";

    public string VerificationStatus { get; private set; } = "Unverified";

    /// <summary>Editorial publication state (B-05). Import never changes it.</summary>
    public PublicationStatus PublicationStatus { get; private set; } = PublicationStatus.Draft;

    /// <summary>When set, the in-review vehicle publishes automatically at this UTC instant (F5B).</summary>
    public DateTimeOffset? ScheduledPublishAt { get; private set; }

    /// <summary>Optimistic concurrency version used for strong ETags / If-Match (F5B).</summary>
    public int Version { get; private set; } = 1;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public IReadOnlyCollection<VehicleMedia> Media => _media.AsReadOnly();

    public bool IsConcept =>
        string.Equals(AvailabilityStatus, "Concept", StringComparison.OrdinalIgnoreCase)
        || Id.EndsWith("-concept-2026", StringComparison.OrdinalIgnoreCase);

    public static Result<Vehicle> Create(VehicleSnapshot snapshot, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(snapshot);

        if (string.IsNullOrWhiteSpace(snapshot.VehicleId))
        {
            return Result.Failure<Vehicle>(Error.Validation("vehicle.id.empty", "Vehicle id is required."));
        }

        var id = snapshot.VehicleId.Trim();
        if (id.Length > VehicleIdMaxLength)
        {
            return Result.Failure<Vehicle>(Error.Validation(
                "vehicle.id.too_long", $"Vehicle id must be at most {VehicleIdMaxLength} characters."));
        }

        var vehicle = new Vehicle(id, clock.UtcNow);
        vehicle.Apply(snapshot, clock);
        return Result.Success(vehicle);
    }

    /// <summary>Idempotent upsert body. Never reads/writes price, listing or VIN.</summary>
    public void Apply(VehicleSnapshot snapshot, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(snapshot);

        BrandSlug = snapshot.BrandSlug;
        BrandName = snapshot.BrandName;
        ModelSlug = snapshot.ModelSlug;
        ModelName = snapshot.ModelName;
        Generation = snapshot.Generation;
        GenerationYearFrom = snapshot.GenerationYearFrom;
        TrimSlug = snapshot.TrimSlug;
        TrimName = snapshot.TrimName;
        ModelYear = snapshot.ModelYear;
        BodyType = snapshot.BodyType;
        FuelType = snapshot.FuelType;
        Transmission = snapshot.Transmission;
        Drivetrain = snapshot.Drivetrain;
        EngineDescription = snapshot.EngineDescription;
        EngineDisplacementCc = snapshot.EngineDisplacementCc;
        PowerHp = snapshot.PowerHp;
        TorqueNm = snapshot.TorqueNm;
        Acceleration0To100S = snapshot.Acceleration0To100S;
        TopSpeedKph = snapshot.TopSpeedKph;
        AvailabilityStatus = string.IsNullOrWhiteSpace(snapshot.AvailabilityStatus)
            ? "OnRequest"
            : snapshot.AvailabilityStatus.Trim();
        Location = snapshot.Location;
        SpecsJson = string.IsNullOrWhiteSpace(snapshot.SpecsJson) ? "{}" : snapshot.SpecsJson;
        ProvenanceJson = string.IsNullOrWhiteSpace(snapshot.ProvenanceJson) ? "{}" : snapshot.ProvenanceJson;
        VerificationStatus = string.IsNullOrWhiteSpace(snapshot.VerificationStatus)
            ? "Unverified"
            : snapshot.VerificationStatus.Trim();

        _media.Clear();
        _media.AddRange(snapshot.Media);
        UpdatedAt = clock.UtcNow;
    }

    /// <summary>
    /// Links the vehicle to its normalized (trim, model year) row. Used by the importer after
    /// resolving Brand → Model → Generation → Trim → TrimYear. Does not touch flat projection
    /// columns or media.
    /// </summary>
    public void AssignTaxonomy(Guid? trimYearId, IClock clock)
    {
        if (TrimYearId == trimYearId)
        {
            return;
        }

        TrimYearId = trimYearId;
        UpdatedAt = clock.UtcNow;
    }

    /// <summary>Restores pre-import state for batch rollback (B-07). Only used by the import service.</summary>
    public void RestoreFromRollback(VehicleSnapshot snapshot, Guid? trimYearId, PublicationStatus publicationStatus, IClock clock)
    {
        Apply(snapshot, clock);
        TrimYearId = trimYearId;
        PublicationStatus = publicationStatus;
        UpdatedAt = clock.UtcNow;
    }

    /// <summary>Draft/Rejected → InReview. Idempotent while already in review.</summary>
    public Result SubmitForReview(IClock clock) =>
        TransitionTo(PublicationStatus.InReview, clock, PublicationStatus.Draft, PublicationStatus.Rejected);

    /// <summary>InReview → Published. Publication blockers are enforced by the application handler (B-05).</summary>
    public Result Publish(IClock clock)
    {
        var result = TransitionTo(PublicationStatus.Published, clock, PublicationStatus.InReview);
        if (result.IsSuccess && ScheduledPublishAt is not null)
        {
            ScheduledPublishAt = null;
            UpdatedAt = clock.UtcNow;
        }

        return result;
    }

    /// <summary>
    /// Schedules automatic publication from InReview (F5B). The scheduled instant must be in the
    /// future; blockers are checked by the application handler before calling this method.
    /// </summary>
    public Result SchedulePublish(DateTimeOffset scheduledAt, IClock clock)
    {
        var now = clock.UtcNow;
        var scheduledUtc = scheduledAt.ToUniversalTime();
        if (scheduledUtc <= now)
        {
            return Result.Failure(Error.Validation(
                "vehicle.publication.schedule_in_future",
                "Scheduled publication time must be in the future."));
        }

        if (PublicationStatus != PublicationStatus.InReview)
        {
            return Result.Failure(Error.Validation(
                "vehicle.publication.invalid_transition",
                $"Vehicle cannot be scheduled from {PublicationStatus}; submit it for review first."));
        }

        ScheduledPublishAt = scheduledUtc;
        UpdatedAt = now;
        RaiseDomainEvent(new VehiclePublishScheduled(Id, scheduledUtc, now));
        return Result.Success();
    }

    /// <summary>Cancels a pending scheduled publication, leaving the vehicle InReview (F5B).</summary>
    public Result CancelScheduledPublish(IClock clock)
    {
        if (PublicationStatus != PublicationStatus.InReview)
        {
            return Result.Failure(Error.Validation(
                "vehicle.publication.invalid_transition",
                $"Vehicle cannot cancel a schedule from {PublicationStatus}."));
        }

        if (ScheduledPublishAt is null)
        {
            return Result.Failure(Error.Validation(
                "vehicle.publication.not_scheduled",
                "Vehicle has no scheduled publication to cancel."));
        }

        ScheduledPublishAt = null;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    /// <summary>Increments the optimistic concurrency token; called by persistence on modification.</summary>
    public void BumpVersion() => Version++;

    /// <summary>InReview → Rejected, so the editor can fix and resubmit.</summary>
    public Result Reject(IClock clock) =>
        TransitionTo(PublicationStatus.Rejected, clock, PublicationStatus.InReview);

    /// <summary>Any non-archived state → Archived. Idempotent once archived.</summary>
    public Result Archive(IClock clock) =>
        TransitionTo(
            PublicationStatus.Archived,
            clock,
            PublicationStatus.Draft,
            PublicationStatus.InReview,
            PublicationStatus.Published,
            PublicationStatus.Rejected);

    private Result TransitionTo(PublicationStatus target, IClock clock, params PublicationStatus[] allowedFrom)
    {
        if (PublicationStatus == target)
        {
            return Result.Success();
        }

        if (!allowedFrom.Contains(PublicationStatus))
        {
            return Result.Failure(Error.Validation(
                "vehicle.publication.invalid_transition",
                $"Vehicle cannot move from {PublicationStatus} to {target}."));
        }

        PublicationStatus = target;
        if (target is PublicationStatus.Archived or PublicationStatus.Rejected or PublicationStatus.Draft)
        {
            ScheduledPublishAt = null;
        }

        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public string Slug => Id;
}

/// <summary>Immutable input for creating/updating a <see cref="Vehicle"/>. No price/VIN/listing.</summary>
public sealed record VehicleSnapshot(
    string VehicleId,
    string BrandSlug,
    string BrandName,
    string ModelSlug,
    string ModelName,
    string? Generation,
    int? GenerationYearFrom,
    string? TrimSlug,
    string? TrimName,
    int ModelYear,
    string BodyType,
    string FuelType,
    string Transmission,
    string Drivetrain,
    string? EngineDescription,
    int? EngineDisplacementCc,
    int? PowerHp,
    int? TorqueNm,
    decimal? Acceleration0To100S,
    int? TopSpeedKph,
    string AvailabilityStatus,
    string? Location,
    string SpecsJson,
    string ProvenanceJson,
    string VerificationStatus,
    IReadOnlyList<VehicleMedia> Media);
