using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// F6A decision-support endpoints: server-side flag enforcement (fail closed with 404),
/// honest missing-data markers, explicit assumptions, short public cache for anonymous callers
/// and private cache for role-evaluated callers. No PII is present in any response.
/// </summary>
[DatabaseReset]
public sealed class CatalogDecisionApiTests : IAsyncDisposable
{
    private const string FlagsAdminPath = "/api/v1/platform/admin/feature-flags";
    private const string TcoPath = "/api/v1/catalog/tco/estimate";
    private const string CompareSummaryPath = "/api/v1/catalog/compare/summary";
    private const string TrimFinderPath = "/api/v1/catalog/compare/trim-finder";
    private const string ReverseBudgetPath = "/api/v1/catalog/compare/reverse-budget";
    private const string FirstVehicle = "bmw-m5-g90-2026";
    private const string SecondVehicle = "bmw-m4-competition-2026";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogDecisionApiTests));

    [DatabaseFact]
    public async Task Every_decision_endpoint_fails_closed_until_its_flag_is_enabled()
    {
        using var anon = _factory.CreateSecureClient();
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, TcoPath, new { vehicleId = FirstVehicle }));
        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, CompareSummaryPath, new { vehicleIds = new[] { FirstVehicle, SecondVehicle } }));
        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, TrimFinderPath, new
        {
            vehicleIds = new[] { FirstVehicle, SecondVehicle },
            constraints = new { fuel = "electric" },
        }));
        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, ReverseBudgetPath, new { monthlyPayment = 500, months = 60 }));
        await AssertFeatureDisabledAsync(await anon.GetAsync($"/api/v1/catalog/vehicles/{FirstVehicle}/trust-signals"));
        await AssertFeatureDisabledAsync(await anon.GetAsync($"/api/v1/catalog/vehicles/{FirstVehicle}/passport"));

        // Enabling only decision.tco leaves the other decision endpoints closed.
        await SetFlagAsync(manager, "decision.tco", enabled: true, rollout: 100);
        var tco = await PostJsonAsync(anon, TcoPath, new { vehicleId = FirstVehicle });
        Assert.Equal(HttpStatusCode.OK, tco.StatusCode);
        Assert.Contains("public", tco.Headers.CacheControl?.ToString() ?? string.Empty);
        Assert.Contains("max-age=30", tco.Headers.CacheControl?.ToString() ?? string.Empty);
        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, CompareSummaryPath, new { vehicleIds = new[] { FirstVehicle, SecondVehicle } }));

        // Kill switch wins over enabled + 100% rollout.
        await SetFlagAsync(manager, "decision.tco", enabled: true, rollout: 100, killSwitch: true);
        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, TcoPath, new { vehicleId = FirstVehicle }));

        await SetFlagAsync(manager, "decision.tco", enabled: false, rollout: 0);
        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, TcoPath, new { vehicleId = FirstVehicle }));
    }

    [DatabaseFact]
    public async Task Tco_compare_summary_and_trim_finder_report_assumptions_and_missing_catalogue_data_honestly()
    {
        using var anon = _factory.CreateSecureClient();
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);
        await SetFlagAsync(manager, "decision.tco", enabled: true, rollout: 100);
        await SetFlagAsync(manager, "decision.compare", enabled: true, rollout: 100);

        var tcoResponse = await PostJsonAsync(anon, TcoPath, new
        {
            vehicleId = FirstVehicle,
            assumptions = new { annualKm = 20_000, years = 3, resaleRatePct = 50, rangePct = 10 },
        });
        Assert.Equal(HttpStatusCode.OK, tcoResponse.StatusCode);
        using var tco = JsonDocument.Parse(await tcoResponse.Content.ReadAsStringAsync());
        var tcoRoot = tco.RootElement;
        Assert.Equal(FirstVehicle, tcoRoot.GetProperty("vehicleId").GetString());
        Assert.Equal("USD", tcoRoot.GetProperty("currency").GetString());
        // Catalog owns no price (ADR-006), so the estimate reports price as missing instead of inventing a total.
        Assert.Equal(JsonValueKind.Null, tcoRoot.GetProperty("price").ValueKind);
        Assert.Equal(JsonValueKind.Null, tcoRoot.GetProperty("total").ValueKind);
        Assert.Contains("price", tcoRoot.GetProperty("missing").EnumerateArray().Select(item => item.GetString()));
        Assert.Equal("catalog-reference-price-and-caller-assumptions", tcoRoot.GetProperty("basis").GetString());
        Assert.True(tcoRoot.TryGetProperty("asOf", out _));
        var assumptions = tcoRoot.GetProperty("assumptions").EnumerateArray()
            .ToDictionary(item => item.GetProperty("key").GetString()!, item => item.GetProperty("value").GetDouble());
        Assert.Equal(20_000, assumptions["annualKm"]);
        Assert.Equal(3, assumptions["years"]);
        Assert.Equal(50, assumptions["resaleRatePct"]);
        Assert.Equal(10, assumptions["rangePct"]);
        Assert.Equal(5, tcoRoot.GetProperty("breakdown").GetArrayLength());

        var summaryResponse = await PostJsonAsync(anon, CompareSummaryPath, new
        {
            vehicleIds = new[] { FirstVehicle, SecondVehicle },
            weights = new { performance = 5, value = 1, efficiency = 1, practicality = 1, trust = 1 },
        });
        Assert.Equal(HttpStatusCode.OK, summaryResponse.StatusCode);
        Assert.Contains("public", summaryResponse.Headers.CacheControl?.ToString() ?? string.Empty);
        var summaryBody = await summaryResponse.Content.ReadAsStringAsync();
        using var summary = JsonDocument.Parse(summaryBody);
        var summaryRoot = summary.RootElement;
        Assert.Equal(2, summaryRoot.GetProperty("vehicles").GetArrayLength());
        var headToHead = summaryRoot.GetProperty("headToHead");
        var scores = headToHead.GetProperty("scores").EnumerateArray().ToArray();
        Assert.Equal(2, scores.Length);
        Assert.All(scores, score =>
        {
            var coverage = score.GetProperty("coverage").GetDouble();
            Assert.InRange(coverage, 0, 1);
            Assert.True(score.TryGetProperty("criteria", out _));
        });
        Assert.True(headToHead.TryGetProperty("tie", out _));
        Assert.True(headToHead.TryGetProperty("winnerId", out _));
        // Catalog owns no price (ADR-006), so the scatter plot has no countable points yet and both
        // vehicles are reported as missing instead of plotting a made-up price axis.
        var scatter = summaryRoot.GetProperty("scatter");
        Assert.Equal(0, scatter.GetProperty("points").GetArrayLength());
        Assert.Equal(2, scatter.GetProperty("missingIds").GetArrayLength());
        Assert.Equal("catalog-reference-data-and-caller-weights", summaryRoot.GetProperty("basis").GetString());
        Assert.True(summaryRoot.TryGetProperty("asOf", out _));
        // No PII / vehicle identifiers beyond the public catalogue id.
        Assert.DoesNotContain("\"vin\"", summaryBody, StringComparison.OrdinalIgnoreCase);

        await AssertProblemAsync(
            await PostJsonAsync(anon, CompareSummaryPath, new { vehicleIds = new[] { FirstVehicle } }),
            HttpStatusCode.BadRequest,
            "decision.vehicles.count");
        await AssertProblemAsync(
            await PostJsonAsync(anon, CompareSummaryPath, new { vehicleIds = new[] { FirstVehicle, FirstVehicle } }),
            HttpStatusCode.BadRequest,
            "decision.vehicles.duplicate");
        await AssertProblemAsync(
            await PostJsonAsync(anon, CompareSummaryPath, new { vehicleIds = new[] { FirstVehicle, "no-such-vehicle" } }),
            HttpStatusCode.NotFound,
            "vehicle.not_found");

        var trimResponse = await PostJsonAsync(anon, TrimFinderPath, new
        {
            vehicleIds = new[] { FirstVehicle, SecondVehicle },
            constraints = new { maxPrice = 1 },
        });
        Assert.Equal(HttpStatusCode.OK, trimResponse.StatusCode);
        using var trim = JsonDocument.Parse(await trimResponse.Content.ReadAsStringAsync());
        var trimRoot = trim.RootElement;
        Assert.True(trimRoot.GetProperty("evaluated").GetBoolean());
        Assert.Equal(0, trimRoot.GetProperty("matches").GetArrayLength());
        var rejected = trimRoot.GetProperty("rejected").EnumerateArray().ToArray();
        Assert.Equal(2, rejected.Length);
        Assert.All(rejected, item =>
        {
            var failures = item.GetProperty("failures").EnumerateArray().ToArray();
            Assert.Contains(failures, failure => failure.GetProperty("constraint").GetString() == "maxPrice");
        });

        var emptyConstraints = await PostJsonAsync(anon, TrimFinderPath, new
        {
            vehicleIds = new[] { FirstVehicle, SecondVehicle },
            constraints = new { },
        });
        Assert.Equal(HttpStatusCode.OK, emptyConstraints.StatusCode);
        using var empty = JsonDocument.Parse(await emptyConstraints.Content.ReadAsStringAsync());
        Assert.False(empty.RootElement.GetProperty("evaluated").GetBoolean());
        Assert.Equal(0, empty.RootElement.GetProperty("matches").GetArrayLength());
    }

    [DatabaseFact]
    public async Task Reverse_budget_computes_principal_and_validates_input()
    {
        using var anon = _factory.CreateSecureClient();
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);
        await SetFlagAsync(manager, "decision.compare", enabled: true, rollout: 100);

        var response = await PostJsonAsync(anon, ReverseBudgetPath, new
        {
            monthlyPayment = 500,
            downPayment = 5_000,
            annualRatePct = 0,
            months = 60,
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = document.RootElement;
        Assert.Equal(35_000m, root.GetProperty("maxPrice").GetDecimal());
        Assert.Equal(30_000m, root.GetProperty("principal").GetDecimal());
        Assert.Equal(35_000m, root.GetProperty("high").GetDecimal());
        Assert.True(root.GetProperty("low").GetDecimal() < root.GetProperty("maxPrice").GetDecimal());
        Assert.True(root.TryGetProperty("asOf", out _));

        await AssertProblemAsync(
            await PostJsonAsync(anon, ReverseBudgetPath, new { monthlyPayment = 0, months = 60 }),
            HttpStatusCode.BadRequest,
            "decision.reverse_budget.monthly_payment");
        await AssertProblemAsync(
            await PostJsonAsync(anon, ReverseBudgetPath, new { monthlyPayment = 500, months = 0 }),
            HttpStatusCode.BadRequest,
            "decision.reverse_budget.months");
        await AssertProblemAsync(
            await PostJsonAsync(anon, ReverseBudgetPath, new { monthlyPayment = 500, annualRatePct = 99, months = 60 }),
            HttpStatusCode.BadRequest,
            "decision.reverse_budget.rate");
    }

    [DatabaseFact]
    public async Task Passport_and_trust_signals_explain_evidence_and_never_claim_verification()
    {
        using var anon = _factory.CreateSecureClient();
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);
        await SetFlagAsync(manager, "decision.evidence", enabled: true, rollout: 100);

        var trustResponse = await anon.GetAsync($"/api/v1/catalog/vehicles/{FirstVehicle}/trust-signals");
        Assert.Equal(HttpStatusCode.OK, trustResponse.StatusCode);
        Assert.Contains("public", trustResponse.Headers.CacheControl?.ToString() ?? string.Empty);
        using var trust = JsonDocument.Parse(await trustResponse.Content.ReadAsStringAsync());
        var trustRoot = trust.RootElement;
        var criteria = trustRoot.GetProperty("criteria").EnumerateArray().ToArray();
        Assert.Equal(
            ["verification", "source", "media"],
            criteria.Select(item => item.GetProperty("key").GetString() ?? string.Empty).ToArray());
        Assert.InRange(trustRoot.GetProperty("score").GetInt32(), 0, 100);
        Assert.Contains(trustRoot.GetProperty("level").GetString(), new[] { "verified", "partial", "unverified" });
        Assert.True(trustRoot.GetProperty("verifiedMedia").GetInt32() <= trustRoot.GetProperty("totalMedia").GetInt32());

        var passportResponse = await anon.GetAsync($"/api/v1/catalog/vehicles/{FirstVehicle}/passport");
        Assert.Equal(HttpStatusCode.OK, passportResponse.StatusCode);
        using var passport = JsonDocument.Parse(await passportResponse.Content.ReadAsStringAsync());
        var passportRoot = passport.RootElement;
        Assert.Equal(FirstVehicle, passportRoot.GetProperty("vehicleId").GetString());
        Assert.Equal("catalog-provenance-and-media", passportRoot.GetProperty("basis").GetString());
        Assert.True(passportRoot.TryGetProperty("provenance", out var provenance));
        Assert.Equal(JsonValueKind.Object, provenance.ValueKind);
        Assert.True(passportRoot.TryGetProperty("trust", out _));
        var missing = passportRoot.GetProperty("missing").EnumerateArray().Select(item => item.GetString()).ToArray();
        // Seed data is Unverified, so the passport must say so instead of presenting it as verified evidence.
        Assert.Contains("verification", missing);
        Assert.True(passportRoot.TryGetProperty("asOf", out _));

        await AssertProblemAsync(
            await anon.GetAsync("/api/v1/catalog/vehicles/no-such-vehicle/passport"),
            HttpStatusCode.NotFound,
            "vehicle.not_found");
        await AssertProblemAsync(
            await anon.GetAsync("/api/v1/catalog/vehicles/no-such-vehicle/trust-signals"),
            HttpStatusCode.NotFound,
            "vehicle.not_found");
    }

    [DatabaseFact]
    public async Task Role_restricted_decision_flag_is_enforced_per_caller_and_never_publicly_cached()
    {
        using var anon = _factory.CreateSecureClient();
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);

        await SetFlagAsync(
            manager,
            "decision.compare",
            enabled: true,
            rollout: 100,
            allowedRoles: ["Admin"]);

        var body = new { vehicleIds = new[] { FirstVehicle, SecondVehicle } };
        await AssertFeatureDisabledAsync(await PostJsonAsync(anon, CompareSummaryPath, body));
        await AssertFeatureDisabledAsync(await PostJsonAsync(manager.Client, CompareSummaryPath, body));

        var allowed = await PostJsonAsync(admin.Client, CompareSummaryPath, body);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        Assert.Contains("private", allowed.Headers.CacheControl?.ToString() ?? string.Empty);
        Assert.Contains("max-age=30", allowed.Headers.CacheControl?.ToString() ?? string.Empty);
    }

    private static async Task<HttpResponseMessage> PostJsonAsync(HttpClient client, string path, object body) =>
        await client.PostAsync(path, JsonContent.Create(body));

    private static async Task AssertFeatureDisabledAsync(HttpResponseMessage response)
    {
        await AssertProblemAsync(response, HttpStatusCode.NotFound, "decision.feature_disabled");
        Assert.Equal("no-store", response.Headers.CacheControl?.ToString());
    }

    private static async Task AssertProblemAsync(
        HttpResponseMessage response,
        HttpStatusCode status,
        string expectedCode)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(expectedCode, document.RootElement.GetProperty("code").GetString());
    }

    private static async Task<string> SetFlagAsync(
        TestAuth manager,
        string key,
        bool enabled,
        int rollout,
        bool killSwitch = false,
        string[]? allowedRoles = null)
    {
        var current = await manager.Client.GetAsync($"{FlagsAdminPath}/{key}");
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
        var response = await manager.PutJsonAsync(
            $"{FlagsAdminPath}/{key}",
            new
            {
                enabled,
                rolloutPercentage = rollout,
                allowedRoles = allowedRoles ?? Array.Empty<string>(),
                killSwitch,
                description = "decision endpoint gate integration test",
            },
            ifMatch: current.Headers.ETag!.Tag);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return response.Headers.ETag!.Tag;
    }

    public ValueTask DisposeAsync()
    {
        _factory.Dispose();
        return ValueTask.CompletedTask;
    }
}
