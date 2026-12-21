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
        Assert.Contains("https://velora.test/email-header.png", message.HtmlBody);
        Assert.Contains("Hello,", message.TextBody);
        Assert.Null(EmailMessageRules.Validate(message));

        var reset = await notifier.SendPasswordResetAsync("user@example.com", "tok-456");
        Assert.True(reset.IsSuccess);
        Assert.Equal(2, outbox.Messages.Count);
        var resetMessage = outbox.Messages[^1];
        Assert.Contains("https://velora.test/reset-password?token=tok-456", resetMessage.TextBody);
        Assert.Contains("https://velora.test/reset-password?token=tok-456", resetMessage.HtmlBody);
        Assert.Contains("https://velora.test/email-header.png", resetMessage.HtmlBody);
    }

    [Fact]
    public void EmailTemplates_BuildLink_escapes_token()
    {
        var link = EmailTemplates.BuildLink("https://velora.test", "verify-email", "a b&c=d");
        Assert.Contains("token=a%20b%26c%3Dd", link);
    }

    [Fact]
    public void EmailTemplates_html_uses_branded_header_and_safe_table_layout()
    {
        var email = EmailTemplates.Verification(
            "https://velora.test/verify-email?token=safe-token",
            "https://cdn.velora.test/");

        Assert.Contains("<html lang=\"fa\" dir=\"rtl\">", email.HtmlBody);
        Assert.Contains("<meta name=\"color-scheme\" content=\"dark\">", email.HtmlBody);
        Assert.Contains("role=\"presentation\"", email.HtmlBody);
        Assert.Contains("display:none;max-height:0", email.HtmlBody);
        Assert.Contains(
            "<img src=\"https://cdn.velora.test/email-header.png\" width=\"600\" height=\"150\" alt=\"VELORA - Premium Automotive\"",
            email.HtmlBody);
        Assert.Contains("dir=\"ltr\"", email.HtmlBody);
        Assert.Contains("target=\"_blank\" rel=\"noopener\"", email.HtmlBody);
        Assert.Contains("background-color:#C8A24A", email.HtmlBody);
        Assert.DoesNotContain("<script", email.HtmlBody, StringComparison.OrdinalIgnoreCase);
        Assert.Null(EmailMessageRules.Validate(new EmailMessage("user@example.com", email.Subject, email.TextBody, email.HtmlBody)));
    }

    [Fact]
    public void EmailTemplates_html_encodes_link_and_supports_password_reset()
    {
        var email = EmailTemplates.PasswordReset(
            "https://velora.test/reset-password?token=\"><script>alert(1)</script>",
            "https://velora.test");

        Assert.Contains("بازیابی رمز عبور", email.Subject);
        Assert.Contains("https://velora.test/email-header.png", email.HtmlBody);
        Assert.DoesNotContain("<script>alert(1)</script>", email.HtmlBody);
        Assert.Contains("&lt;script&gt;alert(1)&lt;/script&gt;", email.HtmlBody);
        Assert.Contains("&quot;&gt;", email.HtmlBody);
        Assert.Contains("Reset your password", email.HtmlBody);
        Assert.Contains("Choose a new VELORA password", email.HtmlBody);
    }

    [Fact]
    public void EmailTemplates_header_image_falls_back_to_link_origin_and_text_wordmark()
    {
        Assert.Equal(
            "https://velora.test/email-header.png",
            EmailTemplates.BuildHeaderImageUrl("https://velora.test/verify-email?token=t"));
        Assert.Equal(
            "https://velora.test/email-header.png",
            EmailTemplates.BuildHeaderImageUrl("https://velora.test/verify-email?token=t", "javascript:alert(1)"));
        Assert.Null(EmailTemplates.BuildHeaderImageUrl("/verify-email?token=t"));

        var derived = EmailTemplates.Verification("https://velora.test/verify-email?token=t");
        Assert.Contains("src=\"https://velora.test/email-header.png\"", derived.HtmlBody);

        var textFallback = EmailTemplates.Verification("/verify-email?token=t");
        Assert.DoesNotContain("<img ", textFallback.HtmlBody);
        Assert.Contains(">VELORA</p>", textFallback.HtmlBody);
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
