using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Platform.Application.FeatureFlags;
using Velora.Platform.Domain.Drafts;

namespace Velora.Platform.Application.Drafts;

public sealed record GetFormDraftQuery(Guid OwnerUserId, string Key) : IQuery<Result<FormDraftDto>>;

public sealed class GetFormDraftHandler(
    IFormDraftRepository repository,
    IPlatformUnitOfWork unitOfWork,
    IClock clock)
    : IQueryHandler<GetFormDraftQuery, Result<FormDraftDto>>
{
    public async Task<Result<FormDraftDto>> HandleAsync(
        GetFormDraftQuery query,
        CancellationToken cancellationToken = default)
    {
        if (!FormDraft.IsValidKey(query.Key))
        {
            return Result.Failure<FormDraftDto>(Error.Validation(
                "form_draft.key.invalid",
                "Draft key must be 1-64 lowercase letters, digits or hyphens and start with a letter or digit."));
        }

        var draft = await repository.GetAsync(query.OwnerUserId, query.Key, cancellationToken);
        if (draft is null)
        {
            return NotFound();
        }

        if (draft.IsExpired(clock.UtcNow))
        {
            // Expired drafts are invisible and removed on read; an owner never sees stale PII.
            repository.Remove(draft);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return NotFound();
        }

        return Result.Success(FormDraftMapper.ToDto(draft));
    }

    private static Result<FormDraftDto> NotFound() =>
        Result.Failure<FormDraftDto>(Error.NotFound("form_draft.not_found", "Draft was not found."));
}

public sealed record SaveFormDraftCommand(
    Guid OwnerUserId,
    string Key,
    int SchemaVersion,
    JsonElement Data,
    int? ExpectedRevision) : ICommand<Result<FormDraftSaveOutcome>>;

public sealed class SaveFormDraftHandler(
    IFormDraftRepository repository,
    IPlatformUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<SaveFormDraftCommand, Result<FormDraftSaveOutcome>>
{
    public async Task<Result<FormDraftSaveOutcome>> HandleAsync(
        SaveFormDraftCommand command,
        CancellationToken cancellationToken = default)
    {
        var payload = JsonPayload.Validate(command.SchemaVersion, command.Data);
        if (payload.IsFailure)
        {
            return Result.Failure<FormDraftSaveOutcome>(payload.Error);
        }

        var existing = await repository.GetAsync(command.OwnerUserId, command.Key, cancellationToken);
        var now = clock.UtcNow;
        var created = false;

        if (existing is null)
        {
            if (command.ExpectedRevision is not null)
            {
                return Result.Failure<FormDraftSaveOutcome>(Error.Conflict(
                    "form_draft.version_conflict",
                    "The draft was removed by another session. Reload it before saving."));
            }

            var createdResult = FormDraft.Create(
                command.OwnerUserId,
                command.Key,
                command.SchemaVersion,
                payload.Value,
                clock);
            if (createdResult.IsFailure)
            {
                return Result.Failure<FormDraftSaveOutcome>(createdResult.Error);
            }

            existing = createdResult.Value;
            await repository.AddAsync(existing, cancellationToken);
            created = true;
        }
        else if (existing.IsExpired(now))
        {
            if (command.ExpectedRevision is not null)
            {
                return Result.Failure<FormDraftSaveOutcome>(Error.Conflict(
                    "form_draft.version_conflict",
                    "The draft expired or was changed by another session. Reload it before saving."));
            }

            var replaced = existing.ReplaceExpired(command.SchemaVersion, payload.Value, clock);
            if (replaced.IsFailure)
            {
                return Result.Failure<FormDraftSaveOutcome>(replaced.Error);
            }
        }
        else
        {
            if (command.ExpectedRevision is null)
            {
                return Result.Failure<FormDraftSaveOutcome>(Error.Conflict(
                    "form_draft.precondition_required",
                    "Updating an existing draft requires its current revision."));
            }

            var updated = existing.Update(
                command.ExpectedRevision.Value,
                command.SchemaVersion,
                payload.Value,
                clock);
            if (updated.IsFailure)
            {
                return Result.Failure<FormDraftSaveOutcome>(updated.Error);
            }
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(new FormDraftSaveOutcome(created, FormDraftMapper.ToDto(existing)));
    }
}

public sealed record DeleteFormDraftCommand(
    Guid OwnerUserId,
    string Key,
    int? ExpectedRevision) : ICommand<Result>;

public sealed class DeleteFormDraftHandler(
    IFormDraftRepository repository,
    IPlatformUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<DeleteFormDraftCommand, Result>
{
    public async Task<Result> HandleAsync(
        DeleteFormDraftCommand command,
        CancellationToken cancellationToken = default)
    {
        if (!FormDraft.IsValidKey(command.Key))
        {
            return Result.Failure(Error.Validation(
                "form_draft.key.invalid",
                "Draft key must be 1-64 lowercase letters, digits or hyphens and start with a letter or digit."));
        }

        var existing = await repository.GetAsync(command.OwnerUserId, command.Key, cancellationToken);
        if (existing is null)
        {
            return Result.Success();
        }

        if (existing.IsExpired(clock.UtcNow))
        {
            repository.Remove(existing);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }

        if (command.ExpectedRevision is not null && command.ExpectedRevision.Value != existing.Revision)
        {
            return Result.Failure(Error.Conflict(
                "form_draft.version_conflict",
                "The draft was updated by another session. Reload it before deleting."));
        }

        repository.Remove(existing);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}

public static class FormDraftMapper
{
    public static FormDraftDto ToDto(FormDraft draft)
    {
        ArgumentNullException.ThrowIfNull(draft);
        using var document = JsonDocument.Parse(draft.Payload);
        return new FormDraftDto(
            draft.Key,
            draft.SchemaVersion,
            draft.Revision,
            document.RootElement.Clone(),
            draft.UpdatedAt,
            draft.ExpiresAt);
    }
}

internal static class JsonPayload
{
    public static Result<string> Validate(int schemaVersion, JsonElement data)
    {
        if (data.ValueKind != JsonValueKind.Object)
        {
            return Result.Failure<string>(Error.Validation(
                "form_draft.data.invalid",
                "Draft data must be a JSON object."));
        }

        var raw = data.GetRawText();
        if (raw.Length > FormDraft.MaxPayloadLength)
        {
            return Result.Failure<string>(Error.Validation(
                "form_draft.data.too_large",
                $"Draft data must not exceed {FormDraft.MaxPayloadLength} characters."));
        }

        try
        {
            using var document = JsonDocument.Parse(raw, new JsonDocumentOptions { MaxDepth = 16 });
            if (document.RootElement.ValueKind != JsonValueKind.Object)
            {
                return Result.Failure<string>(Error.Validation(
                    "form_draft.data.invalid",
                    "Draft data must be a JSON object."));
            }
        }
        catch (JsonException)
        {
            return Result.Failure<string>(Error.Validation(
                "form_draft.data.invalid",
                "Draft data must be valid JSON."));
        }

        return Result.Success(raw);
    }
}
