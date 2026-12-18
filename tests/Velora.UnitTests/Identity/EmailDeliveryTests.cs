using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Velora.Identity.Application;
using Velora.Identity.Infrastructure;

namespace Velora.UnitTests.Identity;

/// <summary>Unit tests for the email contract, templates, queue and sender honesty rules.</summary>
public sealed class EmailDeliveryTests
{
    private static SmtpEmailSender NewSmtpSender() =>
        new(Options.Create(new EmailOptions
        {
            FromAddress = "no-reply@velora.test",
            PublicBaseUrl = "https://velora.test",
        }));

    [Fact]
    public async Task SmtpSender_without_host_is_reported_not_configured()
    {
        var sender = new SmtpEmailSender(Options.Create(new EmailOptions()));
        var result = await sender.SendAsync(new EmailMessage("a@b.com", "Subject", "Body"));

        Assert.True(result.IsNotConfigured);
        Assert.False(result.IsSent);
        Assert.Null(result.Error);
    }

    [Fact]
    public void EmailMessageRules_rejects_invalid_messages()
    {
        Assert.NotNull(EmailMessageRules.Validate(null));
        Assert.NotNull(EmailMessageRules.Validate(new EmailMessage("not-an-email", "s", "b")));
        Assert.NotNull(EmailMessageRules.Validate(new EmailMessage("a@b.com", "", "b")));
        Assert.NotNull(EmailMessageRules.Validate(new EmailMessage("a@b.com", "s", " ")));
    }

    [Fact]
    public async Task InMemoryEmailOutbox_rejects_invalid_and_accepts_valid()
    {
        var queue = new InMemoryEmailOutbox();
        var invalid = await queue.EnqueueAsync(new EmailMessage("not-an-email", "s", "b"));
        Assert.True(invalid.IsFailure);

        var ok = await queue.EnqueueAsync(new EmailMessage("user@example.com", "Subject", "Body"));
        Assert.True(ok.IsSuccess);
        Assert.Single(queue.Messages);
        Assert.Equal("user@example.com", queue.Messages[0].To);
    }

    [Fact]
    public async Task IdentityEmailNotifier_verification_builds_link_and_bilingual_body()
    {
        var outbox = new InMemoryEmailOutbox();
        var notifier = new IdentityEmailNotifier(
            outbox,
            Options.Create(new EmailOptions { PublicBaseUrl = "https://velora.test" }),
            NullLogger<IdentityEmailNotifier>.Instance);

        var result = await notifier.SendEmailVerificationAsync("user@example.com", "tok-123");
        Assert.True(result.IsSuccess);

        var message = Assert.Single(outbox.Messages);
        Assert.Equal("user@example.com", message.To);
        Assert.Equal("تأیید ایمیل VELORA / Verify your VELORA email", message.Subject);
        Assert.Contains("https://velora.test/verify-email?token=tok-123", message.TextBody);
        Assert.Contains("https://velora.test/verify-email?token=tok-123", message.HtmlBody);
        Assert.Contains("Hello,", message.TextBody);

        var reset = await notifier.SendPasswordResetAsync("user@example.com", "tok-456");
        Assert.True(reset.IsSuccess);
        Assert.Equal(2, outbox.Messages.Count);
        var resetMessage = outbox.Messages[^1];
        Assert.Contains("https://velora.test/reset-password?token=tok-456", resetMessage.TextBody);
    }

    [Fact]
    public void EmailTemplates_BuildLink_escapes_token()
    {
        var link = EmailTemplates.BuildLink("https://velora.test", "verify-email", "a b&c=d");
        Assert.Contains("token=a%20b%26c%3Dd", link);
    }

    [Fact]
    public void EmailOutboxProcessor_Backoff_is_exponential_and_capped()
    {
        var baseDelay = TimeSpan.FromMinutes(1);
        var maxDelay = TimeSpan.FromMinutes(10);
        Assert.Equal(baseDelay, EmailOutboxProcessor.Backoff(1, baseDelay, maxDelay));
        Assert.Equal(TimeSpan.FromMinutes(2), EmailOutboxProcessor.Backoff(2, baseDelay, maxDelay));
        Assert.Equal(maxDelay, EmailOutboxProcessor.Backoff(9, baseDelay, maxDelay));
    }
}
