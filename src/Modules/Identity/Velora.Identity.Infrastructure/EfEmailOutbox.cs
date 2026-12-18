using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>Durable email queue backed by `identity.email_outbox`. The body is protected at rest.</summary>
public sealed class EfEmailOutbox(
    IdentityDbContext db,
    IClock clock,
    ISecretProtector protector) : IEmailOutbox
{
    public async Task<Result> EnqueueAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        var validation = EmailMessageRules.Validate(message);
        if (validation is not null)
        {
            return Result.Failure(validation);
        }

        var to = Email.Create(message.To).Value;
        string protectedBody;
        try
        {
            var content = new StoredEmailContent(message.TextBody, message.HtmlBody);
            protectedBody = protector.Protect(OutboxJson.Serialize(content));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return Result.Failure(Error.Failure("email.protection_failed", "Email could not be protected for delivery."));
        }

        db.EmailOutbox.Add(new EmailOutboxMessage
        {
            ToEmail = to,
            Subject = message.Subject,
            ProtectedBody = protectedBody,
            CreatedAt = clock.UtcNow
        });

        try
        {
            await db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (DbUpdateException)
        {
            return Result.Failure(Error.Failure("email.enqueue_failed", "Email could not be queued."));
        }

        return Result.Success();
    }
}

/// <summary>
/// In-process queue used only when no database is configured (unit tests/local demo). Delivery is
/// intentionally not durable in this mode; the database-backed path is the production queue.
/// </summary>
public sealed class InMemoryEmailOutbox : IEmailOutbox
{
    private readonly ConcurrentQueue<EmailMessage> _messages = new();

    public IReadOnlyList<EmailMessage> Messages => _messages.ToArray();

    public Task<Result> EnqueueAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        var validation = EmailMessageRules.Validate(message);
        if (validation is not null)
        {
            return Task.FromResult(Result.Failure(validation));
        }

        _messages.Enqueue(message with { To = Email.Create(message.To).Value });
        return Task.FromResult(Result.Success());
    }
}
