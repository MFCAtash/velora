namespace Velora.IntegrationTests.Infrastructure;

/// <summary>Loopback S3 settings injected by S3 media integration tests.</summary>
public sealed record S3MediaTestSettings(
    string Bucket,
    string Region,
    string ServiceUrl,
    string Prefix,
    string PublicBaseUrl,
    bool ForcePathStyle = true);
