using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Brands;

public sealed record PublishBrandCommand(Guid Id) : ICommand<Result>;

public sealed class PublishBrandHandler(
    IBrandRepository repository,
    IUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<PublishBrandCommand, Result>
{
    public async Task<Result> HandleAsync(PublishBrandCommand command, CancellationToken cancellationToken = default)
    {
        var brand = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (brand is null)
        {
            return Result.Failure(Error.NotFound("brand.not_found", "Brand was not found."));
        }

        var result = brand.Publish(clock);
        if (result.IsFailure)
        {
            return result;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}
