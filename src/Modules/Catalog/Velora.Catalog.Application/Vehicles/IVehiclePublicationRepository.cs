using Velora.BuildingBlocks.Application;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>Read port for the computed publication checklist (B-05).</summary>
public interface IVehiclePublicationRepository
{
    Task<VehiclePublicationChecklistDto?> GetChecklistAsync(
        string vehicleId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Staff-only publication queue across every publication status. Blocker/warning counts use
    /// the same rules as <see cref="GetChecklistAsync"/> so the list and detail never disagree.
    /// </summary>
    Task<PagedResult<VehiclePublicationQueueItemDto>> ListQueueAsync(
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}

public sealed record VehiclePublicationQueueItemDto(
    string Id,
    string BrandName,
    string ModelName,
    string? TrimName,
    int ModelYear,
    string PublicationStatus,
    bool CanPublish,
    int BlockerCount,
    int WarningCount,
    IReadOnlyList<string> UnsatisfiedBlockers,
    int Version = 0,
    DateTimeOffset? ScheduledPublishAt = null);

public sealed record PublicationChecklistItemDto(
    string Code,
    bool IsBlocker,
    bool Satisfied,
    string Detail);

public sealed record VehiclePublicationChecklistDto(
    string VehicleId,
    string PublicationStatus,
    bool CanPublish,
    IReadOnlyList<PublicationChecklistItemDto> Items,
    int Version = 0,
    DateTimeOffset? ScheduledPublishAt = null);
