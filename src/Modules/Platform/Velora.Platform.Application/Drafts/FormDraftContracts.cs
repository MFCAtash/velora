using System.Text.Json;

namespace Velora.Platform.Application.Drafts;

/// <summary>Wire representation of an owner-scoped draft. Never includes the owner id.</summary>
public sealed record FormDraftDto(
    string Key,
    int SchemaVersion,
    int Revision,
    JsonElement Data,
    DateTimeOffset UpdatedAt,
    DateTimeOffset ExpiresAt);

public sealed record FormDraftSaveOutcome(bool Created, FormDraftDto Draft);

public interface IFormDraftRepository
{
    Task<Domain.Drafts.FormDraft?> GetAsync(
        Guid ownerUserId,
        string key,
        CancellationToken cancellationToken = default);

    Task AddAsync(Domain.Drafts.FormDraft draft, CancellationToken cancellationToken = default);

    void Remove(Domain.Drafts.FormDraft draft);

    Task<int> DeleteExpiredAsync(DateTimeOffset now, CancellationToken cancellationToken = default);
}
