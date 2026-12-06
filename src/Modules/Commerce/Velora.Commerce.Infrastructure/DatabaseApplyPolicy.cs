using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Velora.Commerce.Application.Listings;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Reads the database-apply marker. The marker is written by the deploy runbook
/// (or the import tool) only after migrations + seed actually succeeded, so a
/// file-only build can never activate a listing.
/// </summary>
public sealed class DatabaseApplyPolicy : IDatabaseApplyPolicy
{
    private static readonly string[] RelativeCandidates =
    [
        "artifacts/db-apply.json",
        "data/db-apply.json",
    ];

    public DatabaseApplyPolicy(IConfiguration configuration)
    {
        var configured = configuration.GetValue<bool?>("Commerce:DatabaseApplied");
        if (configured == true)
        {
            IsApplied = true;
            AppliedAt = configuration["Commerce:DatabaseAppliedAt"];
            return;
        }

        var markerPath = configuration["Commerce:DatabaseApplyMarker"];
        var file = markerPath is not null
            ? Path.GetFullPath(markerPath)
            : FindMarkerFile();

        if (file is null || !File.Exists(file))
        {
            return;
        }

        try
        {
            using var document = JsonDocument.Parse(File.ReadAllText(file));
            IsApplied = document.RootElement.TryGetProperty("applied", out var applied)
                && applied.ValueKind == JsonValueKind.True;
            AppliedAt = document.RootElement.TryGetProperty("appliedAt", out var appliedAt)
                ? appliedAt.GetString()
                : null;
        }
        catch (JsonException)
        {
            IsApplied = false;
        }
    }

    public bool IsApplied { get; private set; }

    public string? AppliedAt { get; private set; }

    private static string? FindMarkerFile()
    {
        var directory = new DirectoryInfo(Directory.GetCurrentDirectory());
        for (var depth = 0; depth < 6 && directory is not null; depth += 1)
        {
            foreach (var relative in RelativeCandidates)
            {
                var candidate = Path.Combine(directory.FullName, relative);
                if (File.Exists(candidate))
                {
                    return candidate;
                }
            }

            directory = directory.Parent;
        }

        return null;
    }
}
