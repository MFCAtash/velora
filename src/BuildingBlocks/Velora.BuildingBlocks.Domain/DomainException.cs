namespace Velora.BuildingBlocks.Domain;

/// <summary>
/// Thrown when a domain invariant is violated. Expected validation failures should use Result.
/// </summary>
public sealed class DomainException : Exception
{
    public DomainException(string code) : base(code) => Code = code;

    public DomainException(string code, string message) : base(message) => Code = code;

    public string Code { get; }
}
