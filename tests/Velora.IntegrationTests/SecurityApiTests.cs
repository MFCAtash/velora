using System.Net;
using System.Net.Http.Json;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>S1 CSRF + S3 mass-assignment + admin protection integration (real PG).</summary>
[DatabaseReset]
public sealed class SecurityApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(SecurityApiTests));
    [DatabaseFact]
    public async Task Csrf_Unsafe_Identity_Request_Without_Token_Is_Rejected()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new { email = $"u{Guid.NewGuid():N}@example.com", password = "Sup3rSecret!Pass" });

        // Without X-CSRF-TOKEN + antiforgery cookie, request is rejected (not created).
        Assert.True(response.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden,
            $"expected CSRF rejection, got {response.StatusCode}");
    }

    [DatabaseFact]
    public async Task Csrf_Token_Endpoint_Issues_Token()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/auth/antiforgery");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("token", body);
        Assert.Contains("headerName", body);
    }

    [DatabaseFact]
    public async Task Admin_Role_Assignment_Requires_Auth_And_StepUp_And_Csrf()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.PostAsJsonAsync(
            $"/api/v1/auth/users/{Guid.NewGuid()}/roles",
            new { role = "Admin" });

        Assert.True(response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden or HttpStatusCode.BadRequest,
            $"expected auth/step-up/csrf rejection, got {response.StatusCode}");
    }

    [DatabaseFact]
    public async Task Mass_Assignment_Extra_Fields_Do_Not_Overpost_Role_Or_Status()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var slug = $"ma-{Guid.NewGuid():N}"[..20];

        // `role`, `status`, `id`, `createdAt`, `roles` are not part of CreateBrandCommand.
        var response = await auth.PostJsonAsync(
            "/api/v1/catalog/brands",
            new
            {
                name = "Mass Assign Brand",
                slug,
                logoUrl = (string?)null,
                role = "Admin",
                roles = new[] { "Admin" },
                status = "Published",
                id = Guid.NewGuid(),
                createdAt = "2000-01-01T00:00:00Z",
                passwordHash = "x",
            });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var id = await response.Content.ReadFromJsonAsync<Guid>();
        var brand = await auth.Client.GetFromJsonAsync<BrandResponse>($"/api/v1/catalog/brands/{id}");

        Assert.NotNull(brand);
        // BrandStatus.Draft == 0: the body's `status` was ignored.
        Assert.Equal(0, brand!.Status);
    }

    private sealed record BrandResponse(int Status);

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
