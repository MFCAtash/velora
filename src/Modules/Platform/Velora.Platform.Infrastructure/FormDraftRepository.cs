using Microsoft.EntityFrameworkCore;
using Velora.Platform.Application.Drafts;
using Velora.Platform.Domain.Drafts;

namespace Velora.Platform.Infrastructure;

public sealed class FormDraftRepository(PlatformDbContext dbContext) : IFormDraftRepository
{
    public Task<FormDraft?> GetAsync(
        Guid ownerUserId,
        string key,
        CancellationToken cancellationToken = default) =>
        dbContext.FormDrafts.FirstOrDefaultAsync(
            draft => draft.OwnerUserId == ownerUserId && draft.Key == key,
            cancellationToken);

    public async Task AddAsync(FormDraft draft, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(draft);
        await dbContext.FormDrafts.AddAsync(draft, cancellationToken).ConfigureAwait(false);
    }

    public void Remove(FormDraft draft)
    {
        ArgumentNullException.ThrowIfNull(draft);
        dbContext.FormDrafts.Remove(draft);
    }

    public Task<int> DeleteExpiredAsync(DateTimeOffset now, CancellationToken cancellationToken = default) =>
        dbContext.FormDrafts
            .Where(draft => draft.ExpiresAt <= now)
            .ExecuteDeleteAsync(cancellationToken);
}
