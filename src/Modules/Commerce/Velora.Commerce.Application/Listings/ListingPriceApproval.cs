using System.Text.Json;
using FluentValidation;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Pricing;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Domain.Pricing;

namespace Velora.Commerce.Application.Listings;

public sealed record ApproveListingPriceCommand(
    Guid ListingId,
    Guid ChangeId,
    int Revision,
    string ApprovedBy = "",
    Guid? ApprovedByUserId = null) : ICommand<Result<ListingDto>>;

public sealed class ApproveListingPriceHandler(
    IListingRepository repository,
    IPriceBookRepository priceBookRepository,
    ICommerceUnitOfWork unitOfWork,
    IDatabaseApplyPolicy databaseApplyPolicy,
    IClock clock) : ICommandHandler<ApproveListingPriceCommand, Result<ListingDto>>
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<Result<ListingDto>> HandleAsync(
        ApproveListingPriceCommand command,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByIdAsync(command.ListingId, cancellationToken);
        if (listing is null)
        {
            return Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."));
        }

        var pending = listing.PendingPriceChange;
        var result = listing.ApprovePriceChange(
            command.ChangeId,
            command.Revision,
            command.ApprovedBy,
            command.ApprovedByUserId,
            clock);
        if (result.IsFailure)
        {
            return Result.Failure<ListingDto>(result.Error);
        }

        var price = listing.Price!;
        var entry = PriceBookEntry.Create(
            listing.VehicleId,
            pending?.Variant,
            price.BasePrice,
            price.MarketPrice,
            price.EstimatedLandedPrice,
            price.FinalPriceUsd,
            price.Currency,
            price.IsEstimated,
            price.Sellable,
            price.Verified,
            price.VerifiedBy,
            price.Source,
            price.UpdatedAt,
            price.CostsJson,
            price.FxRate is null
                ? "{}"
                : JsonSerializer.Serialize(
                    new { rate = price.FxRate, from = price.FxFrom, to = price.FxTo, date = price.FxDate },
                    JsonOptions),
            clock);

        priceBookRepository.Add(entry);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied));
    }
}

public sealed record RejectListingPriceCommand(
    Guid ListingId,
    Guid ChangeId,
    int Revision,
    string RejectedBy = "",
    string? Reason = null) : ICommand<Result<ListingDto>>;

public sealed class RejectListingPriceHandler(
    IListingRepository repository,
    ICommerceUnitOfWork unitOfWork,
    IDatabaseApplyPolicy databaseApplyPolicy,
    IClock clock) : ICommandHandler<RejectListingPriceCommand, Result<ListingDto>>
{
    public async Task<Result<ListingDto>> HandleAsync(
        RejectListingPriceCommand command,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByIdAsync(command.ListingId, cancellationToken);
        if (listing is null)
        {
            return Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."));
        }

        var result = listing.RejectPriceChange(
            command.ChangeId,
            command.Revision,
            command.RejectedBy,
            command.Reason,
            clock);
        if (result.IsFailure)
        {
            return Result.Failure<ListingDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied));
    }
}

public sealed class ApproveListingPriceValidator : AbstractValidator<ApproveListingPriceCommand>
{
    public ApproveListingPriceValidator()
    {
        RuleFor(x => x.ChangeId).NotEmpty();
        RuleFor(x => x.Revision).GreaterThanOrEqualTo(1);
    }
}

public sealed class RejectListingPriceValidator : AbstractValidator<RejectListingPriceCommand>
{
    public RejectListingPriceValidator()
    {
        RuleFor(x => x.ChangeId).NotEmpty();
        RuleFor(x => x.Revision).GreaterThanOrEqualTo(1);
        RuleFor(x => x.Reason).MaximumLength(500).When(x => !string.IsNullOrWhiteSpace(x.Reason));
    }
}
