namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Canonical extension members of the VELORA RFC 9457 problem contract (ADR-020).
/// The base members are the standard ones (<c>type</c>, <c>title</c>, <c>status</c>,
/// <c>detail</c>, <c>instance</c>); we add a stable machine <c>code</c> and the request
/// <c>traceId</c> so clients and support can correlate without parsing prose.
/// </summary>
public static class ProblemDetailsKeys
{
    /// <summary>Stable machine-readable error code (e.g. <c>brands.notfound</c>).</summary>
    public const string Code = "code";

    /// <summary>Request correlation id (OpenTelemetry trace id, else the ASP.NET request id).</summary>
    public const string TraceId = "traceId";

    /// <summary>Base URI for the <c>type</c> member: <c>{TypeBase}/{code}</c>.</summary>
    public const string TypeBase = "https://velora.example/problems";
}
