using System.Net;
using System.Security.Cryptography;
using System.Text;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// HIBP k-anonymity breach check (P4-4). Only the first 5 hex chars of the SHA-1 are sent;
/// the full password never leaves. On network error, do NOT block registration (honest, log-safe).
/// </summary>
public sealed class HibpBreachChecker(IHttpClientFactory httpClientFactory) : IBreachChecker
{
    private const string RangeEndpoint = "https://api.haveibeenpwned.com/range/";

    public async Task<bool> IsPwnedAsync(string password, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(password))
        {
            return false;
        }

        // HIBP requires SHA-1 (k-anonymity range API); not used for security here.
#pragma warning disable CA5350
        var sha1 = Convert.ToHexString(SHA1.HashData(Encoding.UTF8.GetBytes(password)));
#pragma warning restore CA5350
        var prefix = sha1[..5];
        var suffix = sha1[5..];

        try
        {
            var client = httpClientFactory.CreateClient("hibp");
            client.DefaultRequestHeaders.UserAgent.ParseAdd("VELORA-Identity");

            // Bound the check: registration must not hang on a slow/unreachable third party.
            // On timeout we apply the existing fail-open policy; never block on a service issue.
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(3));

            using var response = await client.GetAsync(RangeEndpoint + prefix, timeout.Token);
            if (response.StatusCode != HttpStatusCode.OK)
            {
                return false; // don't block on service issue
            }

            var body = await response.Content.ReadAsStringAsync(timeout.Token);
            foreach (var line in body.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var colon = line.IndexOf(':', StringComparison.Ordinal);
                var hashSuffix = colon >= 0 ? line[..colon] : line;
                if (hashSuffix.Equals(suffix, StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }

            return false;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception)
        {
            // Offline/no network: do not block; never log password or SHA.
            return false;
        }
    }
}
