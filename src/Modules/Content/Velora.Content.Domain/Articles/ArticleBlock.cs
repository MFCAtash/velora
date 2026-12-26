using Velora.BuildingBlocks.Domain;

namespace Velora.Content.Domain.Articles;

/// <summary>
/// Allowlisted structured content block. Raw HTML is never accepted or rendered: the client maps
/// each type to a safe React component and treats all text as text (F6/6B).
/// </summary>
public sealed record ArticleBlock(
    string Type,
    string? Text = null,
    List<string>? Items = null,
    int? Level = null,
    string? MediaUrl = null,
    string? MediaAlt = null,
    string? Caption = null,
    string? Source = null,
    string? Label = null)
{
    public static readonly IReadOnlySet<string> AllowedTypes = new HashSet<string>(StringComparer.Ordinal)
    {
        "paragraph",
        "heading",
        "quote",
        "callout",
        "image",
        "list",
        "steps",
        "timeline",
        "metrics",
    };

    public static readonly IReadOnlySet<string> TextTypes = new HashSet<string>(StringComparer.Ordinal)
    {
        "paragraph",
        "heading",
        "quote",
        "callout",
    };

    public static readonly IReadOnlySet<string> ItemTypes = new HashSet<string>(StringComparer.Ordinal)
    {
        "list",
        "steps",
        "timeline",
        "metrics",
    };

    public const int MaxTextLength = 8000;
    public const int MaxItems = 20;
    public const int MaxItemLength = 600;
    public const int MaxCaptionLength = 300;

    public static Result Validate(ArticleBlock? block)
    {
        if (block is null)
        {
            return Result.Failure(Error.Validation("article.block.invalid", "Article blocks must not be null."));
        }

        var type = (block.Type ?? string.Empty).Trim().ToLowerInvariant();
        if (!AllowedTypes.Contains(type))
        {
            return Result.Failure(Error.Validation(
                "article.block.type_invalid",
                $"Block type '{block.Type}' is not supported. Allowed types: {string.Join(", ", AllowedTypes)}."));
        }

        if (!string.Equals(type, block.Type, StringComparison.Ordinal))
        {
            return Result.Failure(Error.Validation(
                "article.block.type_invalid",
                "Block type must be lowercase and canonical."));
        }

        if (TextTypes.Contains(type))
        {
            if (string.IsNullOrWhiteSpace(block.Text))
            {
                return Result.Failure(Error.Validation("article.block.text_required", $"{type} blocks require text."));
            }

            if (block.Text.Length > MaxTextLength)
            {
                return Result.Failure(Error.Validation("article.block.text_too_long", $"Block text must be at most {MaxTextLength} characters."));
            }

            if (type == "heading" && block.Level is not (2 or 3))
            {
                return Result.Failure(Error.Validation("article.block.heading_level", "Heading blocks require level 2 or 3."));
            }
        }

        if (ItemTypes.Contains(type))
        {
            if (block.Items is null || block.Items.Count == 0 || block.Items.Count > MaxItems)
            {
                return Result.Failure(Error.Validation(
                    "article.block.items_invalid",
                    $"{type} blocks require between 1 and {MaxItems} items."));
            }

            if (block.Items.Any(item => string.IsNullOrWhiteSpace(item) || item.Length > MaxItemLength))
            {
                return Result.Failure(Error.Validation(
                    "article.block.item_invalid",
                    $"Block items must be non-empty and at most {MaxItemLength} characters."));
            }
        }

        if (type == "image")
        {
            if (string.IsNullOrWhiteSpace(block.MediaUrl) || !IsSafeMediaUrl(block.MediaUrl))
            {
                return Result.Failure(Error.Validation(
                    "article.block.media_url_invalid",
                    "Image blocks require a safe media URL (https:// or /media/processed/)."));
            }

            if (string.IsNullOrWhiteSpace(block.MediaAlt))
            {
                return Result.Failure(Error.Validation("article.block.media_alt_required", "Image blocks require alternative text."));
            }
        }

        if ((block.Caption?.Length ?? 0) > MaxCaptionLength)
        {
            return Result.Failure(Error.Validation("article.block.caption_too_long", $"Captions must be at most {MaxCaptionLength} characters."));
        }

        if ((block.Source?.Length ?? 0) > 300 || (block.Label?.Length ?? 0) > 120)
        {
            return Result.Failure(Error.Validation("article.block.metadata_too_long", "Block source/label metadata is too long."));
        }

        return Result.Success();
    }

    public static bool IsSafeMediaUrl(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return false;
        }

        var trimmed = value.Trim();
        if (trimmed.StartsWith("/media/processed/", StringComparison.Ordinal))
        {
            return !trimmed.Contains("..", StringComparison.Ordinal) &&
                   !trimmed.Contains('\\', StringComparison.Ordinal) &&
                   !trimmed.Contains('"', StringComparison.Ordinal) &&
                   !trimmed.Contains('<', StringComparison.Ordinal);
        }

        return Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
               uri.Scheme == Uri.UriSchemeHttps &&
               string.IsNullOrEmpty(uri.UserInfo);
    }

    public ArticleBlock Normalize() => this with
    {
        Type = Type.Trim().ToLowerInvariant(),
        Text = Text?.Trim(),
        Items = Items?.Select(item => item.Trim()).ToList(),
        MediaUrl = MediaUrl?.Trim(),
        MediaAlt = MediaAlt?.Trim(),
        Caption = Caption?.Trim(),
        Source = Source?.Trim(),
        Label = Label?.Trim(),
    };
}
