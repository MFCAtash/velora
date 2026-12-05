using FluentValidation;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Application.Brands;

public sealed record UpdateBrandCommand(Guid Id, string Name, string Slug, string? LogoUrl) : ICommand<Result>;

public sealed class UpdateBrandHandler(
    IBrandRepository repository,
    IUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<UpdateBrandCommand, Result>
{
    public async Task<Result> HandleAsync(UpdateBrandCommand command, CancellationToken cancellationToken = default)
    {
        var brand = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (brand is null)
        {
            return Result.Failure(Error.NotFound("brand.not_found", "Brand was not found."));
        }

        var slugResult = BrandSlug.Create(command.Slug);
        if (slugResult.IsFailure)
        {
            return Result.Failure(slugResult.Error);
        }

        if (await repository.SlugExistsAsync(slugResult.Value.Value, command.Id, cancellationToken))
        {
            return Result.Failure(Error.Conflict(
                "brand.slug.duplicate",
                $"A brand with slug '{slugResult.Value.Value}' already exists."));
        }

        var rename = brand.Rename(command.Name, clock);
        if (rename.IsFailure)
        {
            return rename;
        }

        var slug = brand.ChangeSlug(command.Slug, clock);
        if (slug.IsFailure)
        {
            return slug;
        }

        var logo = brand.ChangeLogo(command.LogoUrl, clock);
        if (logo.IsFailure)
        {
            return logo;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}

public sealed class UpdateBrandValidator : AbstractValidator<UpdateBrandCommand>
{
    public UpdateBrandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MinimumLength(2).MaximumLength(Brand.NameMaxLength);
        RuleFor(x => x.Slug).NotEmpty().MaximumLength(BrandSlug.MaxLength);
        RuleFor(x => x.LogoUrl).MaximumLength(2048);
    }
}
