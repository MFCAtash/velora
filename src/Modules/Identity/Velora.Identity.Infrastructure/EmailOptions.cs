namespace Velora.Identity.Infrastructure;

/// <summary>
/// Email delivery configuration (`Email` section). The SMTP host is intentionally empty by default:
/// development overrides it to Mailpit, and production fails fast until a real relay is injected.
/// </summary>
public sealed class EmailOptions
{
    public const string SectionName = "Email";

    public string FromAddress { get; set; } = "no-reply@velora.local";

    public string FromDisplayName { get; set; } = "VELORA";

    /// <summary>Public SPA origin used to build verification/reset links (no API prefix).</summary>
    public string PublicBaseUrl { get; set; } = "http://localhost:5173";

    public SmtpOptions Smtp { get; set; } = new();

    public EmailDeliveryOptions Delivery { get; set; } = new();

    public EmailHealthOptions Health { get; set; } = new();
}

public sealed class SmtpOptions
{
    public string Host { get; set; } = string.Empty;

    public int Port { get; set; } = 1025;

    /// <summary>STARTTLS. Mailpit on port 1025 is plaintext, so development leaves this false.</summary>
    public bool UseStartTls { get; set; }

    public string UserName { get; set; } = string.Empty;

    public string Password { get; set; } = string.Empty;

    public int TimeoutSeconds { get; set; } = 30;
}

/// <summary>Durable outbox retry policy; all values are clamped to safe bounds by the processor.</summary>
public sealed class EmailDeliveryOptions
{
    public bool Enabled { get; set; } = true;

    public int BatchSize { get; set; } = 20;

    public int MaxAttempts { get; set; } = 8;

    public TimeSpan BaseRetryDelay { get; set; } = TimeSpan.FromSeconds(10);

    public TimeSpan MaxRetryDelay { get; set; } = TimeSpan.FromMinutes(10);

    public TimeSpan PollInterval { get; set; } = TimeSpan.FromSeconds(10);

    public TimeSpan LeaseDuration { get; set; } = TimeSpan.FromMinutes(2);
}

public sealed class EmailHealthOptions
{
    public TimeSpan PendingWarningAfter { get; set; } = TimeSpan.FromMinutes(5);

    public int DeadLetterWarningCount { get; set; } = 1;
}
