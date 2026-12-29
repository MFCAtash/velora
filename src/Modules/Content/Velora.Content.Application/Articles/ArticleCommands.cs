using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Application.Articles;

public sealed record CreateArticleCommand(
    IReadOnlyList<ArticleTranslationInput> Translations,
    string? ActorId) : ICommand<Result<ArticleDto>>;

public sealed class CreateArticleHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<CreateArticleCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        CreateArticleCommand command,
        CancellationToken cancellationToken = default)
    {
        var created = Article.Create(command.Translations, command.ActorId, clock);
        if (created.IsFailure)
        {
            return Result.Failure<ArticleDto>(created.Error);
        }

        var article = created.Value;
        var conflicts = await repository.FindConflictingSlugsAsync(
            article.Translations.Select(item => (item.Locale, item.Slug)).ToList(),
            excludeArticleId: null,
            cancellationToken);
        if (conflicts.Count > 0)
        {
            return Result.Failure<ArticleDto>(SlugConflict(conflicts));
        }

        await repository.AddAsync(article, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }

    internal static Error SlugConflict(IReadOnlyList<string> conflicts) =>
        Error.Conflict(
            "article.slug_conflict",
            $"The following locale/slug pairs are already in use: {string.Join(", ", conflicts)}.");
}

public sealed record UpdateArticleCommand(
    Guid Id,
    IReadOnlyList<ArticleTranslationInput> Translations,
    string? ChangeSummary,
    string? ActorId,
    int? ExpectedVersion) : ICommand<Result<ArticleDto>>;

public sealed class UpdateArticleHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<UpdateArticleCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        UpdateArticleCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var slugPairs = (command.Translations ?? [])
            .Where(item => item is not null && !string.IsNullOrWhiteSpace(item.Locale) && !string.IsNullOrWhiteSpace(item.Slug))
            .Select(item => (item.Locale.Trim().ToLowerInvariant(), item.Slug.Trim().ToLowerInvariant()))
            .Distinct()
            .ToList();
        if (slugPairs.Count > 0)
        {
            var conflicts = await repository.FindConflictingSlugsAsync(slugPairs, command.Id, cancellationToken);
            if (conflicts.Count > 0)
            {
                return Result.Failure<ArticleDto>(CreateArticleHandler.SlugConflict(conflicts));
            }
        }

        var updated = article.Update(
            command.Translations,
            command.ChangeSummary,
            command.ActorId,
            command.ExpectedVersion,
            clock);
        if (updated.IsFailure)
        {
            return Result.Failure<ArticleDto>(updated.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record SubmitArticleForReviewCommand(Guid Id, string? ActorId, int? ExpectedVersion)
    : ICommand<Result<ArticleDto>>;

public sealed class SubmitArticleForReviewHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<SubmitArticleForReviewCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        SubmitArticleForReviewCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var result = article.SubmitForReview(command.ActorId, command.ExpectedVersion, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ArticleDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record PublishArticleCommand(Guid Id, string? ActorId, int? ExpectedVersion)
    : ICommand<Result<ArticleDto>>;

public sealed class PublishArticleHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<PublishArticleCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        PublishArticleCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var result = article.Publish(command.ActorId, command.ExpectedVersion, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ArticleDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record RejectArticleCommand(Guid Id, string? Reason, string? ActorId, int? ExpectedVersion)
    : ICommand<Result<ArticleDto>>;

public sealed class RejectArticleHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<RejectArticleCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        RejectArticleCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var result = article.Reject(command.ActorId, command.Reason, command.ExpectedVersion, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ArticleDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record ScheduleArticlePublishCommand(Guid Id, DateTimeOffset ScheduledAt, string? ActorId, int? ExpectedVersion)
    : ICommand<Result<ArticleDto>>;

public sealed class ScheduleArticlePublishHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<ScheduleArticlePublishCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        ScheduleArticlePublishCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var result = article.SchedulePublish(command.ScheduledAt, command.ActorId, command.ExpectedVersion, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ArticleDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record CancelScheduledArticlePublishCommand(Guid Id, string? ActorId, int? ExpectedVersion)
    : ICommand<Result<ArticleDto>>;

public sealed class CancelScheduledArticlePublishHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<CancelScheduledArticlePublishCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        CancelScheduledArticlePublishCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var result = article.CancelScheduledPublish(command.ActorId, command.ExpectedVersion, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ArticleDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record ArchiveArticleCommand(Guid Id, string? ActorId, int? ExpectedVersion)
    : ICommand<Result<ArticleDto>>;

public sealed class ArchiveArticleHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<ArchiveArticleCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        ArchiveArticleCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var result = article.Archive(command.ActorId, command.ExpectedVersion, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ArticleDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record RestoreArticleRevisionCommand(
    Guid Id,
    int RevisionNumber,
    string? ChangeSummary,
    string? ActorId,
    int? ExpectedVersion) : ICommand<Result<ArticleDto>>;

public sealed class RestoreArticleRevisionHandler(
    IArticleRepository repository,
    IContentUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<RestoreArticleRevisionCommand, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        RestoreArticleRevisionCommand command,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var result = article.RestoreRevision(
            command.RevisionNumber,
            command.ChangeSummary,
            command.ActorId,
            command.ExpectedVersion,
            clock);
        if (result.IsFailure)
        {
            return Result.Failure<ArticleDto>(result.Error);
        }

        var conflicts = await repository.FindConflictingSlugsAsync(
            article.Translations.Select(item => (item.Locale, item.Slug)).ToList(),
            command.Id,
            cancellationToken);
        if (conflicts.Count > 0)
        {
            return Result.Failure<ArticleDto>(CreateArticleHandler.SlugConflict(conflicts));
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ArticleMapper.ToDto(article));
    }
}
