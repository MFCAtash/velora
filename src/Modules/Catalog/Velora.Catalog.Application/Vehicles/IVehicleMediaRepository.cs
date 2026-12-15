using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>Persistence port for uploaded vehicle media (B-06).</summary>
public interface IVehicleMediaRepository
{
    Task<VehicleMedia?> GetByVehicleAndIdAsync(
        string vehicleId,
        long mediaId,
        CancellationToken cancellationToken = default);

    void Add(VehicleMedia media);
}

public sealed record VehicleMediaUploadDto(
    long Id,
    string VehicleId,
    string File,
    string Status,
    string? ContentType,
    long? SizeBytes,
    int? Width,
    int? Height);
