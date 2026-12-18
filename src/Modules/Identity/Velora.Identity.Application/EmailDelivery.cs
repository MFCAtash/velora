using Velora.BuildingBlocks.Domain;

namespace Velora.Identity.Application;

/// <summary>Outbound transactional email. Bodies are plain text plus an optional HTML alternative.</summary>
public sealed record EmailMessage(string To, string Subject, string TextBody, string? HtmlBody = null);

/// <summary>
/// Outcome of one delivery attempt. "Not configured" is a distinct state so an unconfigured SMTP
/// relay is never reported as a successful send or retried as a permanent failure.
/// </summary>
public sealed record EmailSendResult(bool IsSent, bool IsNotConfigured, string? Error = null)
{
    public static EmailSendResult Success() => new(true, false);

    public static EmailSendResult NotConfigured() => new(false, true);

    public static EmailSendResult Failure(string error) => new(false, false, error);
}

/// <summary>Validates and normalizes an <see cref="EmailMessage"/> before it enters the queue.</summary>
public static class EmailMessageRules
{
    public const int MaxSubjectLength = 256;
    public const int MaxTextBodyLength = 64_000;
    public const int MaxHtmlBodyLength = 128_000;

    public static Error? Validate(EmailMessage? message)
    {
        if (message is null)
        {
            return Error.Validation("email.invalid", "Email message is required.");
        }

        try
        {
            _ = Email.Create(message.To);
        }
        catch (DomainException)
        {
            return Error.Validation("email.invalid", "Invalid email address.");
        }

        if (string.IsNullOrWhiteSpace(message.Subject) || message.Subject.Length > MaxSubjectLength)
        {
            return Error.Validation("email.subject_invalid", "Email subject is required and must be short.");
        }

        if (string.IsNullOrWhiteSpace(message.TextBody) || message.TextBody.Length > MaxTextBodyLength)
        {
            return Error.Validation("email.body_invalid", "Email body is required and must be bounded.");
        }

        if (message.HtmlBody is { Length: > MaxHtmlBodyLength })
        {
            return Error.Validation("email.body_invalid", "Email HTML body is too large.");
        }

        return null;
    }
}

/// <summary>Sends a single rendered message. Implementations never throw for delivery failures.</summary>
public interface IEmailSender
{
    Task<EmailSendResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}

/// <summary>
/// Durable hand-off for outbound email. A successful result means the message is persisted for
/// delivery (or accepted by the in-memory fallback), not that the SMTP server already accepted it.
/// </summary>
public interface IEmailOutbox
{
    Task<Result> EnqueueAsync(EmailMessage message, CancellationToken cancellationToken = default);
}

/// <summary>Renders identity transactional emails and enqueues them.</summary>
public interface IIdentityEmailNotifier
{
    Task<Result> SendEmailVerificationAsync(string email, string token, CancellationToken cancellationToken = default);

    Task<Result> SendPasswordResetAsync(string email, string token, CancellationToken cancellationToken = default);
}
