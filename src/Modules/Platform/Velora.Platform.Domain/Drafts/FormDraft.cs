using Velora.BuildingBlocks.Domain;

namespace Velora.Platform.Domain.Drafts;

/// <summary>
/// Owner-scoped server-side form draft (F2 capability 107). A draft stores only allowlisted,
/// client-sanitized JSON, lives for a hard 24h TTL and is versioned for optimistic concurrency.
/// Access is always bounded by the authenticated owner; one user can never read another user's
/// draft. Draft content is user data, so it is never written to audit logs.
/// </summary>
public sealed class FormDraft : AggregateRoot<Guid>
{
    public const int MaxKeyLength = 64;
    public const int MaxPayloadLength = 20_000;
    public const int MaxSchemaVersion = 100;
    public static readonly TimeSpan TimeToLive = TimeSpan.FromHours(24);

    private FormDraft()
    {
    }

    private FormDraft(
        Guid id,
        Guid ownerUserId,
        string key,
        int schemaVersion,
        string payload,
        DateTimeOffset now) : base(id)
    {
        OwnerUserId = ownerUserId;
        Key = key;
        SchemaVersion = schemaVersion;
        Payload = payload;
        Revision = 1;
        CreatedAt = now;
        UpdatedAt = now;
        ExpiresAt = now + TimeToLive;
    }

    public Guid OwnerUserId { get; private set; }

    public string Key { get; private set; } = string.Empty;

    public int SchemaVersion { get; private set; }

    /// <summary>Monotonic concurrency token exposed as a strong ETag; never reset by updates.</summary>
    public int Revision { get; private set; }

    public string Payload { get; private set; } = "{}";

    public DateTimeOffset UpdatedAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>Draft keys are stable lowercase identifiers such as <c>alert-rule</c>.</summary>
    public static bool IsValidKey(string? key)
    {
        if (string.IsNullOrWhiteSpace(key) || key.Length > MaxKeyLength)
        {
            return false;
        }

        if (!char.IsAsciiLetterOrDigit(key[0]))
        {
            return false;
        }

        foreach (var character in key)
        {
            if (!(char.IsAsciiLetterOrDigit(character) || character == '-'))
            {
                return false;
            }
        }

        return true;
    }

    public bool IsExpired(DateTimeOffset now) => now >= ExpiresAt;

    public static Result<FormDraft> Create(
        Guid ownerUserId,
        string? key,
        int schemaVersion,
        string? payload,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (ownerUserId == Guid.Empty)
        {
            return Result.Failure<FormDraft>(Error.Validation(
                "form_draft.owner.invalid",
                "A draft must belong to an authenticated user."));
        }

        if (!IsValidKey(key))
        {
            return Result.Failure<FormDraft>(Error.Validation(
                "form_draft.key.invalid",
                "Draft key must be 1-64 lowercase letters, digits or hyphens and start with a letter or digit."));
        }

        if (key!.Length > 0 && key.Any(char.IsUpper))
        {
            return Result.Failure<FormDraft>(Error.Validation(
                "form_draft.key.invalid",
                "Draft key must use lowercase letters only."));
        }

        var payloadError = ValidatePayload(schemaVersion, payload);
        if (payloadError is not null)
        {
            return Result.Failure<FormDraft>(payloadError);
        }

        return Result.Success(new FormDraft(
            Guid.NewGuid(),
            ownerUserId,
            key,
            schemaVersion,
            payload!.Trim(),
            clock.UtcNow));
    }

    public Result<FormDraft> Update(
        int expectedRevision,
        int schemaVersion,
        string? payload,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (expectedRevision != Revision)
        {
            return Result.Failure<FormDraft>(Error.Conflict(
                "form_draft.version_conflict",
                "The draft was updated by another session. Reload it before saving."));
        }

        var payloadError = ValidatePayload(schemaVersion, payload);
        if (payloadError is not null)
        {
            return Result.Failure<FormDraft>(payloadError);
        }

        var now = clock.UtcNow;
        SchemaVersion = schemaVersion;
        Payload = payload!.Trim();
        Revision += 1;
        UpdatedAt = now;
        ExpiresAt = now + TimeToLive;
        return Result.Success(this);
    }

    /// <summary>Replaces an expired row in place so the (owner, key) unique index is preserved.</summary>
    public Result<FormDraft> ReplaceExpired(
        int schemaVersion,
        string? payload,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        var payloadError = ValidatePayload(schemaVersion, payload);
        if (payloadError is not null)
        {
            return Result.Failure<FormDraft>(payloadError);
        }

        var now = clock.UtcNow;
        SchemaVersion = schemaVersion;
        Payload = payload!.Trim();
        Revision += 1;
        UpdatedAt = now;
        ExpiresAt = now + TimeToLive;
        return Result.Success(this);
    }

    private static Error? ValidatePayload(int schemaVersion, string? payload)
    {
        if (schemaVersion < 1 || schemaVersion > MaxSchemaVersion)
        {
            return Error.Validation(
                "form_draft.schema_version.invalid",
                $"Draft schema version must be between 1 and {MaxSchemaVersion}.");
        }

        if (string.IsNullOrWhiteSpace(payload))
        {
            return Error.Validation("form_draft.data.invalid", "Draft data is required.");
        }

        var trimmed = payload.Trim();
        if (trimmed.Length > MaxPayloadLength)
        {
            return Error.Validation(
                "form_draft.data.too_large",
                $"Draft data must not exceed {MaxPayloadLength} characters.");
        }

        if (!trimmed.StartsWith('{') || !trimmed.EndsWith('}'))
        {
            return Error.Validation("form_draft.data.invalid", "Draft data must be a JSON object.");
        }

        return null;
    }
}
