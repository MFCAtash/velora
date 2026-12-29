using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>Staff view of one upload waiting in quarantine (B-06). The file is never publicly served.</summary>
public sealed record QuarantinedVehicleMediaDto(
    long Id,
    string VehicleId,
    string File,
    string Status,
    string? ContentType,
    long? SizeBytes,
    int? Width,
    int? Height,
    string? OriginalFileName,
    string? Alt,
    string? Angle,
    DateTimeOffset? LicenseExpiresAt);

public sealed record ListQuarantinedMediaQuery(int Take = 50);

/// <summary>
/// Lists quarantined vehicle uploads for the staff operations cockpit. Requires <c>Media:read</c>
/// at the endpoint; only metadata is returned and the file stays private until scanned.
/// </summary>
public sealed class ListQuarantinedMediaHandler(IVehicleMediaRepository media)
{
    public async Task<IReadOnlyList<QuarantinedVehicleMediaDto>> HandleAsync(
        ListQuarantinedMediaQuery query,
        CancellationToken cancellationToken = default)
    {
        var rows = await media.ListByStatusAsync(MediaStatus.Quarantined, query.Take, cancellationToken);
        return rows
            .Select(row => new QuarantinedVehicleMediaDto(
                row.Id,
                row.VehicleId,
                row.File,
                row.Status.ToString(),
                row.ContentType,
                row.SizeBytes,
                row.Width,
                row.Height,
                row.OriginalFileName,
                row.Alt,
                row.Angle,
                row.LicenseExpiresAt))
            .ToList();
    }
}
