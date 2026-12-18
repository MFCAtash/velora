using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Options;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// SMTP sender using the framework client (no extra package). Works with Mailpit locally
/// (plaintext on 1025) and with STARTTLS relays in production. An empty host is reported as
/// <see cref="EmailSendResult.NotConfigured"/> instead of a fake success.
/// </summary>
public sealed class SmtpEmailSender(IOptions<EmailOptions> options) : IEmailSender
{
    public async Task<EmailSendResult> SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        var validation = EmailMessageRules.Validate(message);
        if (validation is not null)
        {
            return EmailSendResult.Failure($"{validation.Code}: {validation.Message}");
        }

        var smtp = options.Value.Smtp;
        if (string.IsNullOrWhiteSpace(smtp.Host))
        {
            return EmailSendResult.NotConfigured();
        }

        try
        {
            using var mail = new MailMessage
            {
                From = new MailAddress(options.Value.FromAddress, options.Value.FromDisplayName),
                Subject = message.Subject,
                SubjectEncoding = Encoding.UTF8,
                Body = message.TextBody,
                BodyEncoding = Encoding.UTF8,
                IsBodyHtml = false
            };
            mail.To.Add(new MailAddress(message.To));

            if (!string.IsNullOrWhiteSpace(message.HtmlBody))
            {
                // TextBody is the MailMessage body; add only the HTML alternative so the
                // message is a clean multipart/alternative (text/plain + text/html).
                mail.AlternateViews.Add(
                    AlternateView.CreateAlternateViewFromString(message.HtmlBody, Encoding.UTF8, "text/html"));
            }

            using var client = new SmtpClient(smtp.Host, smtp.Port)
            {
                DeliveryMethod = SmtpDeliveryMethod.Network,
                EnableSsl = smtp.UseStartTls,
                Timeout = (int)TimeSpan.FromSeconds(Math.Clamp(smtp.TimeoutSeconds, 1, 300)).TotalMilliseconds
            };

            if (!string.IsNullOrWhiteSpace(smtp.UserName))
            {
                client.Credentials = new NetworkCredential(smtp.UserName, smtp.Password);
            }

            await client.SendMailAsync(mail, cancellationToken).ConfigureAwait(false);
            return EmailSendResult.Success();
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return EmailSendResult.Failure(SafeError(ex));
        }
    }

    private static string SafeError(Exception ex)
    {
        // SMTP errors are stored in the outbox for operators; never include recipient/body/token.
        var text = $"{ex.GetType().Name}: {ex.Message}".ReplaceLineEndings(" ");
        return text.Length <= 500 ? text : text[..500];
    }
}
