using System.Net;

namespace Velora.Identity.Infrastructure;

public sealed record RenderedEmail(string Subject, string TextBody, string HtmlBody);

/// <summary>
/// Bilingual (Persian first, English second) transactional email bodies. Links are the only
/// dynamic content; no user-supplied text is interpolated, so the HTML needs no template engine.
/// </summary>
public static class EmailTemplates
{
    public static RenderedEmail Verification(string link)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(link);

        const string subject = "تأیید ایمیل VELORA / Verify your VELORA email";
        var text = $"""
            سلام،

            برای تأیید نشانی ایمیل حساب VELORA روی پیوند زیر بزنید:
            {link}

            این پیوند یک‌بارمصرف است و پس از انقضا بی‌اعتبار می‌شود. اگر این حساب را شما نساخته‌اید،
            این ایمیل را نادیده بگیرید.

            Hello,

            Verify your VELORA email address with the single-use link below:
            {link}

            If you did not create this account, ignore this message.

            — VELORA
            """;

        var html = WrapHtml(
            "تأیید ایمیل حساب VELORA",
            "برای تأیید نشانی ایمیل روی دکمهٔ زیر بزنید. این پیوند یک‌بارمصرف است.",
            "تأیید ایمیل",
            link,
            "Verify your email",
            "Confirm your VELORA address with the single-use link below.");

        return new RenderedEmail(subject, text, html);
    }

    public static RenderedEmail PasswordReset(string link)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(link);

        const string subject = "بازیابی رمز عبور VELORA / Reset your VELORA password";
        var text = $"""
            سلام،

            برای تعیین رمز عبور تازه برای حساب VELORA روی پیوند زیر بزنید:
            {link}

            این پیوند یک‌بارمصرف است و پس از انقضا بی‌اعتبار می‌شود. اگر درخواست بازیابی رمز
            نداده‌اید، این ایمیل را نادیده بگیرید؛ رمز فعلی شما تغییر نمی‌کند.

            Hello,

            Choose a new VELORA password with the single-use link below:
            {link}

            If you did not request a reset, ignore this message; your current password is unchanged.

            — VELORA
            """;

        var html = WrapHtml(
            "بازیابی رمز عبور VELORA",
            "برای تعیین رمز عبور تازه روی دکمهٔ زیر بزنید. این پیوند یک‌بارمصرف است.",
            "تعیین رمز عبور تازه",
            link,
            "Reset your password",
            "Choose a new VELORA password with the single-use link below.");

        return new RenderedEmail(subject, text, html);
    }

    /// <summary>Builds an absolute link under <paramref name="publicBaseUrl"/> with an escaped token.</summary>
    public static string BuildLink(string publicBaseUrl, string path, string token)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(publicBaseUrl);
        ArgumentException.ThrowIfNullOrWhiteSpace(path);
        ArgumentException.ThrowIfNullOrWhiteSpace(token);

        var baseUri = new Uri(publicBaseUrl.TrimEnd('/') + "/", UriKind.Absolute);
        var relative = path.TrimStart('/') + "?token=" + Uri.EscapeDataString(token);
        return new Uri(baseUri, relative).AbsoluteUri;
    }

    private static string WrapHtml(
        string persianTitle,
        string persianIntro,
        string persianCta,
        string link,
        string englishTitle,
        string englishIntro)
    {
        var safeLink = WebUtility.HtmlEncode(link);
        return $"""
            <!doctype html>
            <html lang="fa" dir="rtl">
            <body style="margin:0;background:#0d0d0f;color:#f2efe8;font-family:Tahoma,Arial,sans-serif">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0f;padding:32px 16px">
                <tr><td align="center">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#17171b;border:1px solid #2c2c33;border-radius:10px;padding:32px">
                    <tr><td>
                      <p style="margin:0 0 24px;font-size:20px;letter-spacing:4px;color:#c9a96a">VELORA</p>
                      <h1 style="margin:0 0 12px;font-size:22px">{WebUtility.HtmlEncode(persianTitle)}</h1>
                      <p style="margin:0 0 24px;line-height:1.9;color:#c9c4ba">{WebUtility.HtmlEncode(persianIntro)}</p>
                      <p style="margin:0 0 24px">
                        <a href="{safeLink}" style="display:inline-block;background:#c9a96a;color:#151517;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold">{WebUtility.HtmlEncode(persianCta)}</a>
                      </p>
                      <p style="margin:0 0 8px;font-size:12px;color:#8b877f">اگر دکمه کار نکرد، این نشانی را در مرورگر باز کنید:</p>
                      <p dir="ltr" style="margin:0 0 28px;font-size:12px;word-break:break-all"><a href="{safeLink}" style="color:#c9a96a">{safeLink}</a></p>
                      <hr style="border:none;border-top:1px solid #2c2c33;margin:0 0 24px" />
                      <div dir="ltr" style="text-align:left">
                        <h2 style="margin:0 0 8px;font-size:16px">{WebUtility.HtmlEncode(englishTitle)}</h2>
                        <p style="margin:0 0 16px;line-height:1.6;color:#c9c4ba">{WebUtility.HtmlEncode(englishIntro)}</p>
                        <p style="margin:0;font-size:12px;color:#8b877f">If you did not request this, ignore this email.</p>
                      </div>
                    </td></tr>
                  </table>
                  <p style="margin:16px 0 0;font-size:11px;color:#6f6b64">VELORA · transactional email</p>
                </td></tr>
              </table>
            </body>
            </html>
            """;
    }
}
