using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Application.FeatureFlags;

public sealed record GetPublicFeatureFlagsQuery(
    string Environment,
    Guid? UserId,
    IReadOnlyCollection<string>? Roles) : IQuery<Result<PublicFeatureFlagsDto>>;

public sealed class GetPublicFeatureFlagsHandler(IFeatureFlagRepository repository)
    : IQueryHandler<GetPublicFeatureFlagsQuery, Result<PublicFeatureFlagsDto>>
{
    public async Task<Result<PublicFeatureFlagsDto>> HandleAsync(
        GetPublicFeatureFlagsQuery query,
        CancellationToken cancellationToken = default)
    {
        var environment = FeatureFlag.NormalizeEnvironment(query.Environment);
        var rows = await repository.ListAsync(environment, cancellationToken);
        var byKey = rows.ToDictionary(flag => flag.Key, StringComparer.Ordinal);

        // Start from the code allowlist, never from arbitrary database rows: an internal or
        // gated flag can never reach the public payload even if its is_public column is wrong.
        var flags = new SortedDictionary<string, bool>(StringComparer.Ordinal);
        foreach (var definition in FeatureFlagCatalog.All.Where(item => item.IsPublic))
        {
            var enabled = byKey.TryGetValue(definition.Key, out var flag)
                && flag.IsPublic
                && FeatureFlagEvaluator.Evaluate(flag, query.Roles, query.UserId);
            flags[definition.Key] = enabled;
        }

        return Result.Success(new PublicFeatureFlagsDto(flags));
    }
}

public sealed record ListFeatureFlagsQuery(string Environment) : IQuery<Result<IReadOnlyList<FeatureFlagDto>>>;

public sealed class ListFeatureFlagsHandler(IFeatureFlagRepository repository)
    : IQueryHandler<ListFeatureFlagsQuery, Result<IReadOnlyList<FeatureFlagDto>>>
{
    public async Task<Result<IReadOnlyList<FeatureFlagDto>>> HandleAsync(
        ListFeatureFlagsQuery query,
        CancellationToken cancellationToken = default)
    {
        var environment = FeatureFlag.NormalizeEnvironment(query.Environment);
        var rows = await repository.ListAsync(environment, cancellationToken);
        // Admin surfaces use the same code-owned public allowlist as the public endpoint; private 6C
        // flags and stray database rows never appear in either admin list or detail responses.
        var visible = rows
            .Where(flag => FeatureFlagCatalog.IsPubliclyAllowlisted(flag.Key) && flag.IsPublic)
            .Select(FeatureFlagMapper.ToDto)
            .ToList();
        return Result.Success<IReadOnlyList<FeatureFlagDto>>(visible);
    }
}

public sealed record GetFeatureFlagQuery(string Key, string Environment) : IQuery<Result<FeatureFlagDto>>;

public sealed class GetFeatureFlagHandler(IFeatureFlagRepository repository)
    : IQueryHandler<GetFeatureFlagQuery, Result<FeatureFlagDto>>
{
    public async Task<Result<FeatureFlagDto>> HandleAsync(
        GetFeatureFlagQuery query,
        CancellationToken cancellationToken = default)
    {
        var key = FeatureFlag.NormalizeKey(query.Key);
        var environment = FeatureFlag.NormalizeEnvironment(query.Environment);
        if (!FeatureFlagCatalog.IsPubliclyAllowlisted(key))
        {
            return Result.Failure<FeatureFlagDto>(Error.NotFound("feature_flag.not_found", "Feature flag was not found."));
        }

        var flag = await repository.GetAsync(key, environment, cancellationToken);
        return flag is null || !flag.IsPublic
            ? Result.Failure<FeatureFlagDto>(Error.NotFound("feature_flag.not_found", "Feature flag was not found."))
            : Result.Success(FeatureFlagMapper.ToDto(flag));
    }
}

public sealed record UpdateFeatureFlagCommand(
    string Key,
    string Environment,
    bool Enabled,
    int RolloutPercentage,
    IReadOnlyCollection<string>? AllowedRoles,
    bool KillSwitch,
    string? Description,
    int? ExpectedVersion,
    string? UpdatedBy) : ICommand<Result<FeatureFlagDto>>;

public sealed class UpdateFeatureFlagHandler(
    IFeatureFlagRepository repository,
    IPlatformUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<UpdateFeatureFlagCommand, Result<FeatureFlagDto>>
{
    public async Task<Result<FeatureFlagDto>> HandleAsync(
        UpdateFeatureFlagCommand command,
        CancellationToken cancellationToken = default)
    {
        var key = FeatureFlag.NormalizeKey(command.Key);
        var environment = FeatureFlag.NormalizeEnvironment(command.Environment);
        if (!FeatureFlagCatalog.IsPubliclyAllowlisted(key))
        {
            return Result.Failure<FeatureFlagDto>(Error.NotFound("feature_flag.not_found", "Feature flag was not found."));
        }

        var existing = await repository.GetAsync(key, environment, cancellationToken);

        if (existing is null)
        {
            if (command.ExpectedVersion is not null)
            {
                return Result.Failure<FeatureFlagDto>(Error.Conflict(
                    "feature_flag.version_conflict",
                    "The feature flag was removed by another writer. Reload it and retry."));
            }

            var created = FeatureFlag.Create(
                key,
                environment,
                command.Enabled,
                command.RolloutPercentage,
                command.AllowedRoles,
                command.KillSwitch,
                command.Description,
                isPublic: true,
                command.UpdatedBy,
                clock);
            if (created.IsFailure)
            {
                return Result.Failure<FeatureFlagDto>(created.Error);
            }

            await repository.AddAsync(created.Value, cancellationToken);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return Result.Success(FeatureFlagMapper.ToDto(created.Value));
        }

        if (command.ExpectedVersion is null)
        {
            return Result.Failure<FeatureFlagDto>(Error.Conflict(
                "feature_flag.precondition_required",
                "Updating an existing feature flag requires the current version precondition."));
        }

        var updated = existing.Update(
            command.Enabled,
            command.RolloutPercentage,
            command.AllowedRoles,
            command.KillSwitch,
            command.Description,
            command.UpdatedBy,
            command.ExpectedVersion,
            clock);
        if (updated.IsFailure)
        {
            return Result.Failure<FeatureFlagDto>(updated.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(FeatureFlagMapper.ToDto(existing));
    }
}
