using System.Text.Json;
using FluentValidation;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Pricing;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Domain.Pricing;

namespace Velora.Commerce.Application.Listings;

public sealed record PriceCostInput(
    string Type,
    decimal Amount,
    string Currency,
    bool IsEstimated,
    string Source,
    DateTimeOffset UpdatedAt);

public sealed record PriceVariantInput(
    string? Variant,
    decimal? BaseUsd,
    decimal? MarketUsd,
    decimal? EstimatedLandedUsd,
    decimal? FinalPriceUsd,
    bool IsEstimated,
    bool Sellable,
    bool Verified,
    string? VerifiedBy,
    string? PriceSource,
    DateTimeOffset? PriceUpdatedAt,
    string? Notes);

public sealed record SetListingPriceCommand(
    Guid ListingId,
    decimal? BasePrice,
    decimal? MarketPrice,
    decimal? EstimatedLandedPrice,
    decimal? FinalPriceUsd,
    string Currency,
    string? Source,
    DateTimeOffset? UpdatedAt,
    bool IsEstimated,
    bool Sellable,
    string? VerifiedBy,
    string? DestinationCountry = null,
    decimal? FxRate = null,
    string? FxFrom = null,
    string? FxTo = null,
    DateOnly? FxDate = null,
    IReadOnlyList<PriceCostInput>? Costs = null,
    IReadOnlyList<PriceVariantInput>? Variants = null) : ICommand<Result<ListingDto>>;

public sealed class SetListingPriceHandler(
    IListingRepository repository,
    IPriceBookRepository priceBookRepository,
    ICommerceUnitOfWork unitOfWork,
    IDatabaseApplyPolicy databaseApplyPolicy,
    IClock clock) : ICommandHandler<SetListingPriceCommand, Result<ListingDto>>
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<Result<ListingDto>> HandleAsync(
        SetListingPriceCommand command,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByIdAsync(command.ListingId, cancellationToken);
        if (listing is null)
        {
            return Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."));
        }

        var input = new ListingPriceInput(
            command.BasePrice,
            command.MarketPrice,
            command.EstimatedLandedPrice,
            command.FinalPriceUsd,
            command.Currency,
            command.Source,
            command.UpdatedAt,
            command.IsEstimated,
            command.Sellable,
            command.VerifiedBy,
            command.DestinationCountry,
            command.FxRate,
            command.FxFrom,
            command.FxTo,
            command.FxDate,
            JsonSerializer.Serialize(command.Costs ?? [], JsonOptions),
            JsonSerializer.Serialize(command.Variants ?? [], JsonOptions));

        Result result;
        try
        {
            result = listing.SetPrice(input, clock);
        }
        catch (DomainException exception)
        {
            return Result.Failure<ListingDto>(Error.Validation(exception.Code, exception.Message));
        }

        if (result.IsFailure)
        {
            return Result.Failure<ListingDto>(result.Error);
        }

        var price = listing.Price!;
        var entry = PriceBookEntry.Create(
            listing.VehicleId,
            command.Variants is { Count: > 0 } variants ? variants[0].Variant : null,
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

public sealed class SetListingPriceValidator : AbstractValidator<SetListingPriceCommand>
{
    public SetListingPriceValidator()
    {
        // ListingId comes from the route ({id:guid}); the body only carries price fields.
        RuleFor(x => x.Currency)
            .NotEmpty()
            .Length(3)
            .Matches("^[A-Za-z]{3}$")
            .WithMessage("Currency must be a 3-letter ISO code.");

        RuleFor(x => x.BasePrice).GreaterThanOrEqualTo(0).When(x => x.BasePrice.HasValue);
        RuleFor(x => x.MarketPrice).GreaterThanOrEqualTo(0).When(x => x.MarketPrice.HasValue);
        RuleFor(x => x.EstimatedLandedPrice).GreaterThanOrEqualTo(0).When(x => x.EstimatedLandedPrice.HasValue);
        RuleFor(x => x.FinalPriceUsd).GreaterThanOrEqualTo(0).When(x => x.FinalPriceUsd.HasValue);
        RuleFor(x => x.FxRate).GreaterThan(0).When(x => x.FxRate.HasValue);

        RuleFor(x => x.Source)
            .NotEmpty()
            .When(x => x.BasePrice.HasValue || x.MarketPrice.HasValue || x.EstimatedLandedPrice.HasValue)
            .WithMessage("A price requires a source.");

        RuleFor(x => x.UpdatedAt)
            .NotNull()
            .When(x => x.BasePrice.HasValue || x.MarketPrice.HasValue || x.EstimatedLandedPrice.HasValue)
            .WithMessage("A price requires an updated-at timestamp.");

        RuleFor(x => x.DestinationCountry)
            .Length(2)
            .Matches("^[A-Za-z]{2}$")
            .When(x => !string.IsNullOrWhiteSpace(x.DestinationCountry));

        RuleFor(x => x.FxFrom)
            .Length(3)
            .When(x => x.FxRate.HasValue);

        RuleFor(x => x.FxTo)
            .Length(3)
            .When(x => x.FxRate.HasValue);

        RuleFor(x => x.FxDate)
            .NotNull()
            .When(x => x.FxRate.HasValue);

        RuleForEach(x => x.Costs).ChildRules(cost =>
        {
            cost.RuleFor(x => x.Type).NotEmpty();
            cost.RuleFor(x => x.Amount).GreaterThanOrEqualTo(0);
            cost.RuleFor(x => x.Currency).Length(3);
            cost.RuleFor(x => x.Source).NotEmpty();
        });
    }
}
