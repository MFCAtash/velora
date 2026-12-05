using FluentValidation;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Application.Brands;

public sealed record CreateBrandCommand(string Name, string Slug, string? LogoUrl) : ICommand<Result<Guid>>;

public sealed class CreateBrandHandler(
    IBrandRepository repository,
    IUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<CreateBrandCommand, Result<Guid>>
{
    public async Task<Result<Guid>> HandleAsync(CreateBrandCommand command, CancellationToken cancellationToken = default)
    {
        var brandResult = Brand.Create(command.Name, command.Slug, command.LogoUrl, clock);
        if (brandResult.IsFailure)
        {
            return Result.Failure<Guid>(brandResult.Error);
        }

        var brand = brandResult.Value;
        if (await repository.SlugExistsAsync(brand.Slug.Value, null, cancellationToken))
        {
            return Result.Failure<Guid>(Error.Conflict(
                "brand.slug.duplicate",
                $"A brand with slug '{brand.Slug.Value}' already exists."));
        }

        repository.Add(brand);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(brand.Id);
    }
}

public sealed class CreateBrandValidator : AbstractValidator<CreateBrandCommand>
{
    public CreateBrandValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty()
            .MinimumLength(2)
            .MaximumLength(Brand.NameMaxLength);

        RuleFor(x => x.Slug)
            .NotEmpty()
            .MaximumLength(BrandSlug.MaxLength)
            .Matches("^[a-zA-Z0-9]+(?:[-_][a-zA-Z0-9]+)*$")
            .WithMessage("Slug may contain letters, digits, hyphens, and underscores.");

        RuleFor(x => x.LogoUrl)
            .MaximumLength(2048)
            .Must(BeAnAbsoluteHttpUrl)
            .When(x => !string.IsNullOrWhiteSpace(x.LogoUrl))
            .WithMessage("Logo URL must be an absolute http(s) URL.");
    }

    private static bool BeAnAbsoluteHttpUrl(string? value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
        (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
}
