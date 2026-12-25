using System.Data.Common;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>JSON payload stored (protected) in <c>identity.email_outbox.protected_body</c>.</summary>
public sealed record StoredEmailContent(string Text, string? Html);

public sealed record EmailOutboxProcessResult(
    int Claimed,
    int Sent,
    int Failed,
    int DeadLettered,
    int NotConfigured);

/// <summary>
/// Claims due rows from `identity.email_outbox` with <c>FOR UPDATE SKIP LOCKED</c> + a lease,
/// sends them through <see cref="IEmailSender"/>, clears the protected body on completion, and
/// retries with exponential backoff before dead-lettering. Safe with multiple API instances.
/// </summary>
public sealed class EmailOutboxProcessor(
    IdentityDbContext db,
    IEmailSender sender,
    ISecretProtector protector,
    IClock clock,
    IOptions<EmailOptions> options,
    ILogger<EmailOutboxProcessor> logger)
{
    private const string ClaimSql = """
        WITH due AS (
            SELECT id
            FROM identity.email_outbox
            WHERE sent_at IS NULL
              AND dead_lettered_at IS NULL
              AND (next_attempt_at IS NULL OR next_attempt_at <= @now)
              AND (locked_until IS NULL OR locked_until <= @now)
            ORDER BY created_at
            LIMIT @batch_size
            FOR UPDATE SKIP LOCKED
        )
        UPDATE identity.email_outbox AS e
        SET locked_until = @lease_until,
            locked_by = @worker
        FROM due
        WHERE e.id = due.id
        RETURNING e.id, e.to_email, e.subject, e.protected_body, e.attempts;
        """;

    private static readonly string WorkerId =
        string.Create(CultureInfo.InvariantCulture, $"email-{Environment.ProcessId}-{Guid.NewGuid():N}");

    public async Task<EmailOutboxProcessResult> ProcessBatchAsync(CancellationToken cancellationToken = default)
    {
        var delivery = options.Value.Delivery;
        var batchSize = Math.Clamp(delivery.BatchSize, 1, 200);
        var maxAttempts = Math.Max(1, delivery.MaxAttempts);
        var baseDelay = Positive(delivery.BaseRetryDelay, TimeSpan.FromSeconds(10));
        var maxDelay = Positive(delivery.MaxRetryDelay, TimeSpan.FromMinutes(10));
        var lease = Positive(delivery.LeaseDuration, TimeSpan.FromMinutes(2));
        var pollInterval = Positive(delivery.PollInterval, TimeSpan.FromSeconds(10));

        var now = clock.UtcNow;
        var claimed = await ClaimAsync(batchSize, now, now + lease, cancellationToken).ConfigureAwait(false);
        if (claimed.Count == 0)
        {
            return new EmailOutboxProcessResult(0, 0, 0, 0, 0);
        }

        var sent = 0;
        var failed = 0;
        var deadLettered = 0;
        var notConfigured = 0;

        foreach (var row in claimed)
        {
            cancellationToken.ThrowIfCancellationRequested();

            EmailSendResult result;
            try
            {
                result = await SendRowAsync(row, cancellationToken).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = EmailSendResult.Failure($"{ex.GetType().Name}: {ex.Message}");
            }

            var completedAt = clock.UtcNow;

            if (result.IsSent)
            {
                await db.EmailOutbox
                    .Where(x => x.Id == row.Id)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(x => x.SentAt, completedAt)
                        .SetProperty(x => x.ProtectedBody, string.Empty)
                        .SetProperty(x => x.LockedUntil, (DateTimeOffset?)null)
                        .SetProperty(x => x.LockedBy, (string?)null)
                        .SetProperty(x => x.NextAttemptAt, (DateTimeOffset?)null)
                        .SetProperty(x => x.LastError, (string?)null), cancellationToken)
                    .ConfigureAwait(false);

                sent++;
                VeloraDiagnostics.EmailOutboxSent.Add(1);
                if (logger.IsEnabled(LogLevel.Debug))
                {
                    logger.LogDebug("Email outbox message {MessageId} sent.", row.Id);
                }

                continue;
            }

            if (result.IsNotConfigured)
            {
                // Leave the row pending, but not claimable again before the poll interval so an
                // unconfigured relay is not hammered every tick.
                var notBefore = completedAt + pollInterval;
                await db.EmailOutbox
                    .Where(x => x.Id == row.Id)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(x => x.LockedUntil, (DateTimeOffset?)null)
                        .SetProperty(x => x.LockedBy, (string?)null)
                        .SetProperty(x => x.NextAttemptAt, notBefore), cancellationToken)
                    .ConfigureAwait(false);
                notConfigured++;
                VeloraDiagnostics.EmailOutboxNotConfigured.Add(1);
                if (logger.IsEnabled(LogLevel.Debug))
                {
                    logger.LogDebug("Email outbox message {MessageId} left pending because SMTP is not configured.", row.Id);
                }

                continue;
            }

            var attempts = row.Attempts + 1;
            var deadLetter = attempts >= maxAttempts;
            var nextAttemptAt = deadLetter ? (DateTimeOffset?)null : completedAt + Backoff(attempts, baseDelay, maxDelay);
            var error = TruncateError(result.Error);

            await db.EmailOutbox
                .Where(x => x.Id == row.Id)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(x => x.Attempts, attempts)
                    .SetProperty(x => x.LastError, error)
                    .SetProperty(x => x.NextAttemptAt, nextAttemptAt)
                    .SetProperty(x => x.DeadLetteredAt, deadLetter ? completedAt : (DateTimeOffset?)null)
                    .SetProperty(x => x.LockedUntil, (DateTimeOffset?)null)
                    .SetProperty(x => x.LockedBy, (string?)null), cancellationToken)
                .ConfigureAwait(false);

            if (deadLetter)
            {
                // A dead-lettered message will never be sent; drop the token-bearing body.
                await db.EmailOutbox
                    .Where(x => x.Id == row.Id)
                    .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.ProtectedBody, string.Empty), cancellationToken)
                    .ConfigureAwait(false);
            }

            failed++;
            VeloraDiagnostics.EmailOutboxFailed.Add(1);
            if (deadLetter)
            {
                deadLettered++;
                VeloraDiagnostics.EmailOutboxDeadLettered.Add(1);
            }

            logger.LogWarning(
                "Email outbox message {MessageId} failed (attempt {Attempts}); deadLetter={DeadLetter}.",
                row.Id,
                attempts,
                deadLetter);
        }

        return new EmailOutboxProcessResult(claimed.Count, sent, failed, deadLettered, notConfigured);
    }

    /// <summary>Exponential backoff capped at <paramref name="maxDelay"/> (attempt 1 = base delay).</summary>
    public static TimeSpan Backoff(int attempts, TimeSpan baseDelay, TimeSpan maxDelay)
    {
        var exponent = Math.Max(0, attempts - 1);
        var ticks = baseDelay.Ticks * Math.Pow(2, exponent);
        var capped = Math.Min(ticks, maxDelay.Ticks);
        return TimeSpan.FromTicks((long)capped);
    }

    private async Task<EmailSendResult> SendRowAsync(ClaimedEmail row, CancellationToken cancellationToken)
    {
        StoredEmailContent? content;
        try
        {
            content = OutboxJson.Deserialize<StoredEmailContent>(protector.Unprotect(row.ProtectedBody));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return EmailSendResult.Failure($"email.payload_unreadable: {ex.GetType().Name}");
        }

        if (content is null || string.IsNullOrWhiteSpace(content.Text))
        {
            return EmailSendResult.Failure("email.payload_empty");
        }

        return await sender
            .SendAsync(new EmailMessage(row.ToEmail, row.Subject, content.Text, content.Html), cancellationToken)
            .ConfigureAwait(false);
    }

    private async Task<IReadOnlyList<ClaimedEmail>> ClaimAsync(
        int batchSize,
        DateTimeOffset now,
        DateTimeOffset leaseUntil,
        CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        var wasClosed = connection.State != System.Data.ConnectionState.Open;
        if (wasClosed)
        {
            await db.Database.OpenConnectionAsync(cancellationToken).ConfigureAwait(false);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = ClaimSql;
            AddParameter(command, "now", now);
            AddParameter(command, "batch_size", batchSize);
            AddParameter(command, "lease_until", leaseUntil);
            AddParameter(command, "worker", WorkerId);

            var rows = new List<ClaimedEmail>(batchSize);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
            while (await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
            {
                rows.Add(new ClaimedEmail(
                    reader.GetFieldValue<Guid>(0),
                    reader.GetString(1),
                    reader.GetString(2),
                    reader.GetString(3),
                    reader.GetInt32(4)));
            }

            return rows;
        }
        finally
        {
            if (wasClosed)
            {
                await db.Database.CloseConnectionAsync().ConfigureAwait(false);
            }
        }
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }

    private static TimeSpan Positive(TimeSpan value, TimeSpan fallback) => value > TimeSpan.Zero ? value : fallback;

    private static string? TruncateError(string? error)
    {
        if (string.IsNullOrWhiteSpace(error))
        {
            return null;
        }

        var singleLine = error.ReplaceLineEndings(" ");
        return singleLine.Length <= 1000 ? singleLine : singleLine[..1000];
    }

    private sealed record ClaimedEmail(Guid Id, string ToEmail, string Subject, string ProtectedBody, int Attempts);
}
