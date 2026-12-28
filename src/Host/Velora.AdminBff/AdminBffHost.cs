namespace Velora.AdminBff;

/// <summary>
/// Marker type for <c>WebApplicationFactory&lt;AdminBffHost&gt;</c> so integration tests can boot
/// this host without clashing with the public API's top-level <c>Program</c> class.
/// </summary>
public sealed class AdminBffHost;
