using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class InventoryVehicleInspectionApiTests : IAsyncDisposable
{
    private const string Path = "/api/v1/inventory/vehicles/bmw-m5-g90-2026/inspection";
    private const string CsrfHeader = "X-CSRF-TOKEN";
    private const string IdempotencyHeader = "Idempotency-Key";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(InventoryVehicleInspectionApiTests));

    [DatabaseFact]
    public async Task Get_returns_honest_404_when_no_inspection_is_recorded()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync(Path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("inspection.not_found", problem.RootElement.GetProperty("code").GetString());
    }

    [DatabaseFact]
    public async Task Inventory_manager_records_and_replaces_the_single_report()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.InventoryManager);

        var first = await auth.PutJsonAsync(Path, new
        {
            score = 92,
            inspectorName = "  Sara Ahmadi  ",
            inspectedOn = "2026-11-23",
            note = "  checked in PDI  ",
            items = new object[]
            {
                new { code = "interior", status = "watch", detail = " light surface mark " },
                new { code = "body_paint", status = "OK", detail = (string?)null },
                new { code = "tires", status = "Ok", detail = "80%" },
            },
        });

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var created = await first.Content.ReadFromJsonAsync<InspectionResponse>();
        Assert.NotNull(created);
        Assert.Equal("bmw-m5-g90-2026", created!.VehicleId);
        Assert.Equal(92, created.Score);
        Assert.Equal("Sara Ahmadi", created.InspectorName);
        Assert.Equal("2026-11-23", created.InspectedOn);
        Assert.Equal("checked in PDI", created.Note);
        Assert.NotEqual(default, created.RecordedAt);
        Assert.Equal(["body_paint", "tires", "interior"], created.Items.Select(item => item.Code).ToArray());
        Assert.Equal(["Ok", "Ok", "Watch"], created.Items.Select(item => item.Status).ToArray());
        Assert.Equal("light surface mark", created.Items[2].Detail);

        using var reader = _factory.CreateSecureClient();
        var get = await reader.GetAsync(Path);
        Assert.Equal(HttpStatusCode.OK, get.StatusCode);
        Assert.Contains("public", get.Headers.CacheControl?.ToString() ?? string.Empty);
        Assert.Contains("max-age=60", get.Headers.CacheControl?.ToString() ?? string.Empty);
        var fetched = await get.Content.ReadFromJsonAsync<InspectionResponse>();
        Assert.NotNull(fetched);
        Assert.Equal(92, fetched!.Score);
        Assert.Equal(["body_paint", "tires", "interior"], fetched.Items.Select(item => item.Code).ToArray());

        // The report is replaced, never duplicated, and an unscored report stays honestly null.
        var second = await auth.PutJsonAsync(Path, new
        {
            score = (int?)null,
            inspectorName = "Reza Karimi",
            inspectedOn = "2026-12-01",
            note = (string?)null,
            items = new object[]
            {
                new { code = "documents", status = "Attention", detail = "missing transit plate" },
            },
        });

        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var replaced = await second.Content.ReadFromJsonAsync<InspectionResponse>();
        Assert.NotNull(replaced);
        Assert.Null(replaced!.Score);
        Assert.Equal("Reza Karimi", replaced.InspectorName);
        var only = Assert.Single(replaced.Items);
        Assert.Equal("documents", only.Code);
        Assert.Equal("Attention", only.Status);

        var afterReplace = await reader.GetFromJsonAsync<InspectionResponse>(Path);
        Assert.NotNull(afterReplace);
        Assert.Null(afterReplace!.Score);
        Assert.Equal("2026-12-01", afterReplace.InspectedOn);
        Assert.Single(afterReplace.Items);
    }

    [DatabaseFact]
    public async Task Put_rejects_invalid_payloads_with_the_standard_problem_shape()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.InventoryManager);

        await AssertValidationAsync(
            auth,
            Payload(score: 101),
            "inspection.score.out_of_range");
        await AssertValidationAsync(
            auth,
            Payload(inspectedOn: "2026-13-40"),
            "inspection.inspected_on.invalid");
        await AssertValidationAsync(
            auth,
            Payload(inspectorName: " "),
            "inspection.inspector.required");
        await AssertValidationAsync(
            auth,
            Payload(items: []),
            "inspection.items.required");
        await AssertValidationAsync(
            auth,
            Payload(items: [new { code = "engine", status = "Ok", detail = (string?)null }]),
            "inspection.item.code.unknown");
        await AssertValidationAsync(
            auth,
            Payload(items:
            [
                new { code = "tires", status = "Ok", detail = (string?)null },
                new { code = "tires", status = "Watch", detail = (string?)null },
            ]),
            "inspection.item.code.duplicate");
        await AssertValidationAsync(
            auth,
            Payload(items: [new { code = "tires", status = "1", detail = (string?)null }]),
            "inspection.item.status.invalid");
        await AssertValidationAsync(
            auth,
            Payload(items: [new { code = "tires", status = "99", detail = (string?)null }]),
            "inspection.item.status.invalid");

        // Rejected writes must not leave a report behind.
        using var reader = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.NotFound, (await reader.GetAsync(Path)).StatusCode);
    }

    [DatabaseFact]
    public async Task Put_requires_authentication_csrf_and_inspection_permission()
    {
        using var anonymous = _factory.CreateSecureClient();
        var anonymousResponse = await PutWithCsrfAsync(anonymous, Payload());
        Assert.Equal(HttpStatusCode.Unauthorized, anonymousResponse.StatusCode);

        await using var customer = await TestAuth.SignInAsync(_factory);
        var noCsrf = await customer.Client.PutAsJsonAsync(Path, Payload());
        Assert.Equal(HttpStatusCode.BadRequest, noCsrf.StatusCode);
        Assert.Equal("application/problem+json", noCsrf.Content.Headers.ContentType?.MediaType);

        var forbidden = await customer.PutJsonAsync(Path, Payload());
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
        Assert.Equal("application/problem+json", forbidden.Content.Headers.ContentType?.MediaType);

        using var reader = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.NotFound, (await reader.GetAsync(Path)).StatusCode);
    }

    private static object Payload(
        int? score = 90,
        string? inspectorName = "Sara Ahmadi",
        string? inspectedOn = "2026-11-23",
        string? note = null,
        object[]? items = null) => new
        {
            score,
            inspectorName,
            inspectedOn,
            note,
            items = items ?? [new { code = "tires", status = "Ok", detail = (string?)null }],
        };

    private static async Task AssertValidationAsync(TestAuth auth, object body, string expectedCode)
    {
        var response = await auth.PutJsonAsync(Path, body);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(expectedCode, problem.RootElement.GetProperty("code").GetString());
    }

    private static async Task<HttpResponseMessage> PutWithCsrfAsync(HttpClient client, object body)
    {
        var csrf = await client.GetFromJsonAsync<CsrfToken>("/api/v1/auth/antiforgery");
        Assert.NotNull(csrf);

        var request = new HttpRequestMessage(HttpMethod.Put, Path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(CsrfHeader, csrf!.Token);
        request.Headers.Add(IdempotencyHeader, Guid.NewGuid().ToString("N"));
        return await client.SendAsync(request);
    }

    private sealed record CsrfToken(string Token, string HeaderName);

    private sealed record InspectionItemResponse(string Code, string Status, string? Detail);

    private sealed record InspectionResponse(
        string VehicleId,
        int? Score,
        string InspectorName,
        string InspectedOn,
        DateTimeOffset RecordedAt,
        string? Note,
        IReadOnlyList<InspectionItemResponse> Items);

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
