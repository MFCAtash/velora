using Velora.BuildingBlocks.Application;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Application.Listings;

public interface IListingRepository
{
    Task<Listing?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<Listing?> GetByVehicleIdAsync(string vehicleId, CancellationToken cancellationToken = default);

    Task<Listing?> GetByReferenceAsync(string reference, CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<Listing> Items, long Total)> ListAsync(
        int page,
        int pageSize,
        ListingStatus? status,
        string? vehicleId,
        bool publicOnly,
        CancellationToken cancellationToken = default);

    Task<bool> ReferenceExistsAsync(string reference, CancellationToken cancellationToken = default);

    void Add(Listing listing);
}

public interface ICommerceUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

/// <summary>
/// Operational flag that records whether the database migration/seed apply has
/// actually run. Activation is refused while this is false, so a file-only data
/// build can never be mistaken for a live listing.
/// </summary>
public interface IDatabaseApplyPolicy
{
    bool IsApplied { get; }

    string? AppliedAt { get; }
}
