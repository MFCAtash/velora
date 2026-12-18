using Velora.Identity.Application;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>Records queued email messages; never sends anything (delivery is disabled in the factory).</summary>
public sealed class RecordingEmailSender : IEmailSender
{
    public List<EmailMessage> Sent { get; } = new();

    public Task<EmailSendResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        Sent.Add(message);
        return Task.FromResult(EmailSendResult.Success());
    }
}
