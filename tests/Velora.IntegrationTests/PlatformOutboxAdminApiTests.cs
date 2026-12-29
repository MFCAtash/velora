using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Catalog.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class PlatformOutboxAdminApiTests : IAsyncDisposable
{
    private const string StatsPath = "/api/v1/platform/outbox/stats";
    private const string DeadLettersPath = "/api/v1/platform/outbox/dead-letters";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(PlatformOutboxAdminApiTests));

    [DatabaseFact]
    public async Task Outbox_admin_requires_permissions_and_reports_stats()
    {
        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(StatsPath)).StatusCode);

        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.Client.GetAsync(StatsPath)).StatusCode);

        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);
        var stats = await support.Client.GetAsync(StatsPath);
        Assert.Equal(HttpStatusCode.OK, stats.StatusCode);
        Assert.Contains("no-store", stats.Headers.CacheControl?.ToString() ?? string.Empty);
        var statsJson = await stats.Content.ReadFromJsonAsync<OutboxStats>();
        Assert.NotNull(statsJson);
        Assert.Equal(0, statsJson!.Pending);
        Assert.Equal(0, statsJson.DeadLettered);
    }

    [DatabaseFact]
    public async Task Deferred_outbox_rows_are_listed_for_readers_only()
    {
        var delayedId = Guid.CreateVersion7();
        var plainPendingId = Guid.CreateVersion7();
        var processedId = Guid.CreateVersion7();
        var deadId = Guid.CreateVersion7();
        // PostgreSQL timestamptz stores microseconds; align the expectation to the DB precision.
        var rawNow = DateTimeOffset.UtcNow;
        var now = rawNow.AddTicks(-(rawNow.Ticks % TimeSpan.TicksPerMicrosecond));
        await SeedOutboxAsync(db =>
        {
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = delayedId,
                Module = "content",
                Type = "ArticlePublishScheduled",
                Payload = "{}",
                OccurredAt = now.AddMinutes(-5),
                NextAttemptAt = now.AddHours(2),
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = plainPendingId,
                Module = "Catalog",
                Type = "catalog.vehicle.published",
                Payload = "{}",
                OccurredAt = now,
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = processedId,
                Module = "Catalog",
                Type = "catalog.vehicle.published",
                Payload = "{}",
                OccurredAt = now.AddMinutes(-5),
                ProcessedAt = now,
                NextAttemptAt = now.AddHours(1),
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = deadId,
                Module = "Catalog",
                Type = "catalog.vehicle.published",
                Payload = "{}",
                OccurredAt = now.AddMinutes(-5),
                DeadLetteredAt = now,
                Attempts = 10,
                NextAttemptAt = now.AddHours(1),
            });
        });

        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await anonymous.GetAsync("/api/v1/platform/outbox/deferred")).StatusCode);

        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        Assert.Equal(
            HttpStatusCode.Forbidden,
            (await customer.Client.GetAsync("/api/v1/platform/outbox/deferred")).StatusCode);

        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);
        var response = await support.Client.GetAsync("/api/v1/platform/outbox/deferred");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("no-store", response.Headers.CacheControl?.ToString() ?? string.Empty);
        var rows = await response.Content.ReadFromJsonAsync<List<OutboxMessageView>>();
        Assert.NotNull(rows);
        Assert.Contains(rows!, row => row.Id == delayedId && row.NextAttemptAt == now.AddHours(2));
        Assert.DoesNotContain(rows!, row => row.Id == plainPendingId);
        Assert.DoesNotContain(rows!, row => row.Id == processedId);
        Assert.DoesNotContain(rows!, row => row.Id == deadId);
    }

    [DatabaseFact]
    public async Task Dead_letters_can_be_inspected_replayed_once_and_audited()
    {
        var deadId = Guid.CreateVersion7();
        var pendingId = Guid.CreateVersion7();
        await SeedOutboxAsync(db =>
        {
            var now = DateTimeOffset.UtcNow;
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = deadId,
                Module = "Catalog",
                Type = "catalog.vehicle.published",
                Payload = "{\"vehicleId\":\"v1\"}",
                OccurredAt = now.AddMinutes(-10),
                DeadLetteredAt = now.AddMinutes(-1),
                Attempts = 10,
                LastError = "boom",
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = pendingId,
                Module = "Catalog",
                Type = "catalog.vehicle.published",
                Payload = "{}",
                OccurredAt = now,
                Attempts = 0,
            });
        });

        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);
        var stats = await support.Client.GetFromJsonAsync<OutboxStats>(StatsPath);
        Assert.NotNull(stats);
        Assert.True(stats!.Pending >= 1);
        Assert.True(stats.DeadLettered >= 1);

        var list = await support.Client.GetFromJsonAsync<List<OutboxMessageView>>(DeadLettersPath);
        Assert.NotNull(list);
        Assert.Contains(list!, item => item.Id == deadId && item.Attempts == 10 && item.LastError == "boom");
        Assert.DoesNotContain(list!, item => item.Id == pendingId);

        // Support has read-only access: replay is forbidden.
        var forbiddenReplay = await support.PostJsonAsync($"/api/v1/platform/outbox/{deadId}/replay", new { });
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenReplay.StatusCode);

        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        var replay = await admin.PostJsonAsync($"/api/v1/platform/outbox/{deadId}/replay", new { });
        Assert.Equal(HttpStatusCode.OK, replay.StatusCode);
        using (var replayJson = JsonDocument.Parse(await replay.Content.ReadAsStringAsync()))
        {
            Assert.Equal(deadId, replayJson.RootElement.GetProperty("id").GetGuid());
            Assert.True(replayJson.RootElement.GetProperty("replayed").GetBoolean());
        }

        var replayed = await admin.Client.GetFromJsonAsync<OutboxMessageView>($"/api/v1/platform/outbox/{deadId}");
        Assert.NotNull(replayed);
        Assert.Null(replayed!.DeadLetteredAt);
        Assert.Equal(0, replayed.Attempts);
        Assert.Null(replayed.LastError);

        // Replay is not repeatable: once pending, it is no longer a dead letter.
        var again = await admin.PostJsonAsync($"/api/v1/platform/outbox/{deadId}/replay", new { });
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
        AssertProblem(again, "outbox.not_dead_letter");

        var missing = await admin.PostJsonAsync($"/api/v1/platform/outbox/{Guid.NewGuid()}/replay", new { });
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        AssertProblem(missing, "outbox.not_found");

        using var scope = _factory.Services.CreateScope();
        var audit = scope.ServiceProvider.GetRequiredService<IAuditQuery>();
        var events = await audit.SearchAsync(new AuditQuery(Module: "Platform", Action: "outbox.replay"));
        Assert.Contains(events.Items, item => item.ResourceId == deadId.ToString());
    }

    [DatabaseFact]
    public async Task Purge_removes_only_terminal_rows_past_retention_and_audits()
    {
        var now = DateTimeOffset.UtcNow;
        var oldProcessed = Guid.CreateVersion7();
        var oldDead = Guid.CreateVersion7();
        var freshDead = Guid.CreateVersion7();
        await SeedOutboxAsync(db =>
        {
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = oldProcessed,
                Module = "Catalog",
                Type = "t",
                Payload = "{}",
                OccurredAt = now.AddDays(-40),
                ProcessedAt = now.AddDays(-40),
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = oldDead,
                Module = "Catalog",
                Type = "t",
                Payload = "{}",
                OccurredAt = now.AddDays(-100),
                DeadLetteredAt = now.AddDays(-100),
                Attempts = 10,
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = freshDead,
                Module = "Catalog",
                Type = "t",
                Payload = "{}",
                OccurredAt = now.AddMinutes(-5),
                DeadLetteredAt = now.AddMinutes(-5),
                Attempts = 10,
            });
        });

        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        var future = await admin.PostJsonAsync("/api/v1/platform/outbox/purge", new
        {
            processedBefore = now.AddDays(1),
        });
        Assert.Equal(HttpStatusCode.BadRequest, future.StatusCode);
        AssertProblem(future, "outbox.purge.cutoff_invalid");

        var purge = await admin.PostJsonAsync("/api/v1/platform/outbox/purge", new { });
        Assert.Equal(HttpStatusCode.OK, purge.StatusCode);
        var result = await purge.Content.ReadFromJsonAsync<OutboxPurgeResult>();
        Assert.NotNull(result);
        Assert.Equal(1, result!.ProcessedDeleted);
        Assert.Equal(1, result.DeadLetterDeleted);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var remaining = await db.OutboxMessages.AsNoTracking().Select(m => m.Id).ToListAsync();
        Assert.DoesNotContain(oldProcessed, remaining);
        Assert.DoesNotContain(oldDead, remaining);
        Assert.Contains(freshDead, remaining);

        var audit = scope.ServiceProvider.GetRequiredService<IAuditQuery>();
        var events = await audit.SearchAsync(new AuditQuery(Module: "Platform", Action: "outbox.purge"));
        Assert.Contains(events.Items, item => item.ResourceId == "retention");
    }

    [DatabaseFact]
    public async Task Purge_is_forbidden_for_support_and_customers()
    {
        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);
        var forbidden = await support.PostJsonAsync("/api/v1/platform/outbox/purge", new { });
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        var customerForbidden = await customer.PostJsonAsync("/api/v1/platform/outbox/purge", new { });
        Assert.Equal(HttpStatusCode.Forbidden, customerForbidden.StatusCode);
    }

    private async Task SeedOutboxAsync(Action<CatalogDbContext> seed)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        seed(db);
        await db.SaveChangesAsync();
    }

    private static void AssertProblem(HttpResponseMessage response, string expectedCode)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var document = JsonDocument.Parse(response.Content.ReadAsStringAsync().GetAwaiter().GetResult());
        Assert.Equal(expectedCode, document.RootElement.GetProperty("code").GetString());
    }

    public ValueTask DisposeAsync()
    {
        _factory.Dispose();
        return ValueTask.CompletedTask;
    }
}
