using System.Net;

namespace Velora.Identity.Infrastructure;

public sealed record RenderedEmail(string Subject, string TextBody, string HtmlBody);

/// <summary>
/// Bilingual (Persian first, English second) transactional email bodies. Links are the only
/// dynamic content; no user-supplied text is interpolated, so the HTML needs no template engine.
/// The HTML layout is table-based with inline styles for broad email-client support, uses the
/// branded <c>email-header.png</c> when an absolute public base URL is available, and falls back
/// to a text wordmark when images or an absolute URL are unavailable.
/// </summary>
public static class EmailTemplates
{
    private const string HeaderAssetName = "email-header.png";
    private const string HeaderAlt = "VELORA - Premium Automotive";

    public static RenderedEmail Verification(string link, string? publicBaseUrl = null)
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
            "پیوند تأیید ایمیل VELORA — یک‌بارمصرف / Verify your VELORA email",
            "تأیید ایمیل حساب VELORA",
            "برای تأیید نشانی ایمیل روی دکمهٔ زیر بزنید. این پیوند یک‌بارمصرف است.",
            "تأیید ایمیل",
            link,
            "Verify your email",
            "Confirm your VELORA address with the single-use link below.",
            publicBaseUrl);

        return new RenderedEmail(subject, text, html);
    }

    public static RenderedEmail PasswordReset(string link, string? publicBaseUrl = null)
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
            "پیوند بازیابی رمز عبور VELORA — یک‌بارمصرف / Reset your VELORA password",
            "بازیابی رمز عبور VELORA",
            "برای تعیین رمز عبور تازه روی دکمهٔ زیر بزنید. این پیوند یک‌بارمصرف است.",
            "تعیین رمز عبور تازه",
            link,
            "Reset your password",
            "Choose a new VELORA password with the single-use link below.",
            publicBaseUrl);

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

    /// <summary>
    /// Resolves the branded header image from the public origin. Only absolute HTTP(S) URLs are
    /// accepted; when the configured base is unusable the link origin is used instead, and when
    /// neither is absolute the template omits the image and keeps the text wordmark.
    /// </summary>
    public static string? BuildHeaderImageUrl(string link, string? publicBaseUrl = null)
    {
        var candidate = IsAbsoluteHttpUrl(publicBaseUrl) ? publicBaseUrl! : link;
        return IsAbsoluteHttpUrl(candidate)
            ? new Uri(new Uri(candidate.Trim(), UriKind.Absolute), "/" + HeaderAssetName).AbsoluteUri
            : null;
    }

    private static bool IsAbsoluteHttpUrl(string? value) =>
        !string.IsNullOrWhiteSpace(value)
        && Uri.TryCreate(value.Trim(), UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    private static string WrapHtml(
        string preheader,
        string persianTitle,
        string persianIntro,
        string persianCta,
        string link,
        string englishTitle,
        string englishIntro,
        string? publicBaseUrl)
    {
        var safeLink = WebUtility.HtmlEncode(link);
        var headerImageUrl = BuildHeaderImageUrl(link, publicBaseUrl);
        var headerMarkup = headerImageUrl is null
            ? """<p style="margin:0;padding:26px 30px;font-size:22px;letter-spacing:6px;color:#C8A24A;">VELORA</p>"""
            : $"""<img src="{WebUtility.HtmlEncode(headerImageUrl)}" width="600" height="150" alt="{HeaderAlt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;text-decoration:none;">""";

        return $"""
            <!doctype html>
            <html lang="fa" dir="rtl">
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1">
              <meta name="color-scheme" content="dark">
              <meta name="supported-color-schemes" content="dark">
              <title>{WebUtility.HtmlEncode(persianTitle)}</title>
            </head>
            <body style="margin:0;padding:0;background-color:#0B0E14;color:#F6F3EA;font-family:Tahoma,'Segoe UI',Arial,sans-serif;">
              <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">{WebUtility.HtmlEncode(preheader)}</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#0B0E14;">
                <tr>
                  <td align="center" style="padding:28px 14px;">
                    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#141821;border:1px solid #2A3140;border-radius:12px;">
                      <tr><td style="padding:0;line-height:0;">{headerMarkup}</td></tr>
                      <tr>
                        <td dir="rtl" style="padding:28px 30px 6px;text-align:right;">
                          <h1 style="margin:0 0 12px;font-size:22px;line-height:1.5;color:#F6F3EA;">{WebUtility.HtmlEncode(persianTitle)}</h1>
                          <p style="margin:0 0 22px;font-size:15px;line-height:1.9;color:#D5D0C6;">{WebUtility.HtmlEncode(persianIntro)}</p>
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
                            <tr><td style="border-radius:8px;background-color:#C8A24A;">
                              <a href="{safeLink}" target="_blank" rel="noopener" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:bold;line-height:1.4;color:#0B0E14;text-decoration:none;border-radius:8px;">{WebUtility.HtmlEncode(persianCta)}</a>
                            </td></tr>
                          </table>
                          <p style="margin:0 0 8px;font-size:12px;line-height:1.8;color:#A8B0BD;">اگر دکمه کار نکرد، این نشانی را در مرورگر باز کنید:</p>
                          <p dir="ltr" style="margin:0 0 24px;font-size:12px;line-height:1.7;word-break:break-all;text-align:left;"><a href="{safeLink}" target="_blank" rel="noopener" style="color:#D8BC7E;">{safeLink}</a></p>
                          <hr style="border:none;border-top:1px solid #2A3140;margin:0 0 22px;">
                        </td>
                      </tr>
                      <tr>
                        <td dir="ltr" style="padding:0 30px 28px;text-align:left;">
                          <h2 style="margin:0 0 8px;font-size:16px;line-height:1.5;color:#F6F3EA;">{WebUtility.HtmlEncode(englishTitle)}</h2>
                          <p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#D5D0C6;">{WebUtility.HtmlEncode(englishIntro)}</p>
                          <p style="margin:0;font-size:12px;line-height:1.7;color:#A8B0BD;">If you did not request this, ignore this email.</p>
                        </td>
                      </tr>
                    </table>
                    <p dir="ltr" style="margin:18px 0 0;font-size:11px;line-height:1.6;color:#8C95A5;text-align:center;">VELORA · Premium Automotive · transactional email</p>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;
    }
}
