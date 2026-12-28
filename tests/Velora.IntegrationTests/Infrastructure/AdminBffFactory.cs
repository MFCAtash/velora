using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.AdminBff;
using Velora.Identity.Application;
using Velora.Identity.Infrastructure;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// Boots the real <c>Velora.AdminBff</c> host against a disposable per-test-class PostgreSQL
/// database. Uses the identity schema only, but shares the same safe test database naming and
/// reset pipeline as <see cref="VeloraApiFactory"/>.
/// </summary>
public sealed class AdminBffFactory : WebApplicationFactory<AdminBffHost>
{
    private readonly string _connectionString;

    public AdminBffFactory(Type testClassType)
    {
        _connectionString = VeloraApiFactory.ConnectionStringFor(testClassType);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        // UseSetting is visible to `builder.Configuration` during Program's service registration,
        // so Identity takes its durable EF path against this test class's database.
        builder.UseSetting("ConnectionStrings:Identity", _connectionString);
        builder.UseSetting("ConnectionStrings:Catalog", _connectionString);
        builder.UseSetting("Email:Delivery:Enabled", "false");
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Identity"] = _connectionString,
                ["ConnectionStrings:Catalog"] = _connectionString,
                ["Email:Delivery:Enabled"] = "false",
                ["Outbox:Enabled"] = "false",
            });
        });

        // No outbound HIBP call when tests create users through the real Identity service.
        builder.ConfigureServices(services =>
        {
            services.AddSingleton<IBreachChecker, NoOpBreachChecker>();
        });
    }

    /// <summary>
    /// HTTPS client with automatic redirects disabled. Cookies are attached explicitly per request
    /// because the admin auth cookie is minted with the host's own ticket format.
    /// </summary>
    public HttpClient CreateAdminClient() =>
        CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false,
            HandleCookies = false,
        });
}
