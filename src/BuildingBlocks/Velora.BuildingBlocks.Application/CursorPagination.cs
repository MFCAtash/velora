using System.Text;
using System.Text.Json;

namespace Velora.BuildingBlocks.Application;

/// <summary>Cursor pagination request (RFC-style stable paging; complements offset <see cref="PagedResult{T}"/>).</summary>
public sealed record CursorPaginationRequest
{
    public int PageSize { get; init; } = 20;

    public string? Cursor { get; init; }

    public int NormalizedPageSize(int max = 100) => Math.Clamp(PageSize, 1, max);
}

/// <summary>Opaque cursor carrying stable sort key(s) + id. Base64url-encoded JSON.</summary>
public static class Cursor
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static string Encode<T>(T value)
    {
        var json = JsonSerializer.Serialize(value, JsonOptions);
        return Base64UrlEncode(Encoding.UTF8.GetBytes(json));
    }

    public static T? Decode<T>(string? cursor)
    {
        if (string.IsNullOrWhiteSpace(cursor))
        {
            return default;
        }

        try
        {
            var json = Encoding.UTF8.GetString(Base64UrlDecode(cursor));
            return JsonSerializer.Deserialize<T>(json, JsonOptions);
        }
        catch (Exception ex) when (ex is FormatException or JsonException or ArgumentException)
        {
            throw new Domain.DomainException("cursor.invalid");
        }
    }

    private static string Base64UrlEncode(byte[] bytes)
        => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] Base64UrlDecode(string value)
    {
        var padded = value.Replace('-', '+').Replace('_', '/');
        padded = padded.PadRight(padded.Length + (4 - padded.Length % 4) % 4, '=');
        return Convert.FromBase64String(padded);
    }
}
