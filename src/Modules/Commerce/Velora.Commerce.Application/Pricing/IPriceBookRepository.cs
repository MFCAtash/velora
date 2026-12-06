using Velora.Commerce.Domain.Pricing;

namespace Velora.Commerce.Application.Pricing;

public interface IPriceBookRepository
{
    Task<IReadOnlyList<PriceBookEntry>> ListAsync(
        string? vehicleId,
        int take,
        CancellationToken cancellationToken = default);

    void Add(PriceBookEntry entry);
}
