using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Application.FeatureFlags;

/// <summary>
/// Deterministic feature flag evaluation (F5B, §7.5):
/// disabled or kill-switched → off; non-empty allowedRoles requires an intersecting role;
/// rollout 0 is off, 100 is on, partial rollout buckets by a stable hash of key/environment/subject.
/// No PII is included in the bucket input beyond the opaque user id.
/// </summary>
public static class FeatureFlagEvaluator
{
    public static bool Evaluate(FeatureFlag flag, IReadOnlyCollection<string>? roles, Guid? userId)
    {
        ArgumentNullException.ThrowIfNull(flag);

        if (!flag.Enabled || flag.KillSwitch)
        {
            return false;
        }

        if (flag.AllowedRoles.Count > 0)
        {
            if (roles is null || roles.Count == 0)
            {
                return false;
            }

            if (!flag.AllowedRoles.Any(allowed => roles.Contains(allowed, StringComparer.OrdinalIgnoreCase)))
            {
                return false;
            }
        }

        if (flag.RolloutPercentage <= 0)
        {
            return false;
        }

        if (flag.RolloutPercentage >= 100)
        {
            return true;
        }

        var subject = userId?.ToString("N") ?? "anonymous";
        return Bucket(flag.Key, flag.Environment, subject) < flag.RolloutPercentage;
    }

    /// <summary>Stable bucket in [0, 100) for a flag/environment/subject triple.</summary>
    public static int Bucket(string key, string environment, string subject)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes($"{key}:{environment}:{subject}"));
        var value = BinaryPrimitives.ReadUInt32BigEndian(hash.AsSpan(0, 4));
        return (int)(value % 100);
    }
}
