namespace Velora.Catalog.Application.Vehicles;

/// <summary>Read port for the computed publication checklist (B-05).</summary>
public interface IVehiclePublicationRepository
{
    Task<VehiclePublicationChecklistDto?> GetChecklistAsync(
        string vehicleId,
        CancellationToken cancellationToken = default);
}

public sealed record PublicationChecklistItemDto(
    string Code,
    bool IsBlocker,
    bool Satisfied,
    string Detail);

public sealed record VehiclePublicationChecklistDto(
    string VehicleId,
    string PublicationStatus,
    bool CanPublish,
    IReadOnlyList<PublicationChecklistItemDto> Items);
