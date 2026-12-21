using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

public sealed class IdentityEmailNotifier(
    IEmailOutbox queue,
    IOptions<EmailOptions> options,
    ILogger<IdentityEmailNotifier> logger) : IIdentityEmailNotifier
{
    public Task<Result> SendEmailVerificationAsync(string email, string token, CancellationToken cancellationToken = default) =>
        EnqueueAsync(
            email,
            token,
            (link) => EmailTemplates.Verification(link, options.Value.PublicBaseUrl),
            "verification",
            cancellationToken);

    public Task<Result> SendPasswordResetAsync(string email, string token, CancellationToken cancellationToken = default) =>
        EnqueueAsync(
            email,
            token,
            (link) => EmailTemplates.PasswordReset(link, options.Value.PublicBaseUrl),
            "password-reset",
            cancellationToken);

    private async Task<Result> EnqueueAsync(
        string email,
        string token,
        Func<string, RenderedEmail> render,
        string kind,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(token))
        {
            return Result.Failure(Error.Validation("email.invalid", "Email and token are required."));
        }

        string link;
        try
        {
            link = EmailTemplates.BuildLink(options.Value.PublicBaseUrl, kind == "verification" ? "verify-email" : "reset-password", token);
        }
        catch (UriFormatException)
        {
            logger.LogError("Email:PublicBaseUrl is not a valid absolute URL; {Kind} email was not queued.", kind);
            return Result.Failure(Error.Failure("email.link_invalid", "Email link configuration is invalid."));
        }

        var rendered = render(link);
        var result = await queue
            .EnqueueAsync(new EmailMessage(email, rendered.Subject, rendered.TextBody, rendered.HtmlBody), cancellationToken)
            .ConfigureAwait(false);

        if (result.IsFailure)
        {
            // Code only: recipient, token and body are never logged.
            logger.LogWarning("Email queue rejected {Kind} message: {Code}", kind, result.Error.Code);
        }

        return result;
    }
}
