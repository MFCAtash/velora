using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Auditing;

public sealed class AuditChangeInterceptorTests
{
    private static AuditTestDbContext NewContext(FakeClock clock) =>
        new(new DbContextOptionsBuilder<AuditTestDbContext>()
            .UseInMemoryDatabase($"audit-{Guid.NewGuid():N}")
            .AddInterceptors(new AuditChangeInterceptor(clock, new NullAuditContext()))
            .Options);

    [Fact]
    public async Task Added_auditable_entity_writes_chained_create_row_and_masks_secrets()
    {
        var clock = new FakeClock();
        using var db = NewContext(clock);
        var id = Guid.NewGuid();

        db.Widgets.Add(new AuditableWidget { Id = id, Name = "Alpha", Quantity = 1, PasswordHash = "super-secret-hash" });
        await db.SaveChangesAsync();

        var row = Assert.Single(await db.AuditEntries.AsNoTracking().ToListAsync());
        Assert.Equal(AuditLogCategories.Change, row.Category);
        Assert.Equal("create", row.Action);
        Assert.Equal(nameof(AuditableWidget), row.Resource);
        Assert.Equal(id.ToString(), row.ResourceId);
        Assert.Equal(string.Empty, row.PreviousHash);
        Assert.Equal(row.EventHash, AuditHashChain.Compute(row));
        Assert.DoesNotContain("super-secret-hash", row.Changes ?? string.Empty, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Modified_entity_records_only_changed_properties_and_links_previous_hash()
    {
        var clock = new FakeClock();
        using var db = NewContext(clock);
        db.Widgets.Add(new AuditableWidget { Id = Guid.NewGuid(), Name = "Alpha", Quantity = 1 });
        await db.SaveChangesAsync();

        var widget = await db.Widgets.SingleAsync();
        widget.Name = "Beta";
        widget.Quantity = 5;
        await db.SaveChangesAsync();

        var rows = await db.AuditEntries.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
        Assert.Equal(2, rows.Count);
        var update = rows[1];
        Assert.Equal("update", update.Action);
        Assert.Equal(rows[0].EventHash, update.PreviousHash);

        var changes = ParseChanges(update.Changes);
        Assert.Equal(2, changes.Count);
        Assert.Contains(changes, c => c.GetProperty("property").GetString() == "Name" && c.GetProperty("masked").GetBoolean() == false);
        Assert.DoesNotContain(changes, c => c.GetProperty("property").GetString() == "PasswordHash");
    }

    [Fact]
    public async Task Sensitive_property_is_recorded_as_masked_without_values()
    {
        var clock = new FakeClock();
        using var db = NewContext(clock);
        db.Widgets.Add(new AuditableWidget { Id = Guid.NewGuid(), Name = "Alpha", PasswordHash = "old-secret" });
        await db.SaveChangesAsync();

        var widget = await db.Widgets.SingleAsync();
        widget.PasswordHash = "new-secret-value";
        await db.SaveChangesAsync();

        var update = await db.AuditEntries.AsNoTracking().OrderBy(x => x.Id).LastAsync();
        var change = Assert.Single(ParseChanges(update.Changes), c => c.GetProperty("property").GetString() == "PasswordHash");
        Assert.True(change.GetProperty("masked").GetBoolean());
        Assert.Equal(JsonValueKind.Null, change.GetProperty("before").ValueKind);
        Assert.Equal(JsonValueKind.Null, change.GetProperty("after").ValueKind);
        Assert.DoesNotContain("new-secret-value", update.Changes ?? string.Empty, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Non_auditable_entity_is_never_recorded()
    {
        var clock = new FakeClock();
        using var db = NewContext(clock);
        db.PlainWidgets.Add(new PlainWidget { Id = Guid.NewGuid(), Name = "not-audited" });
        await db.SaveChangesAsync();

        Assert.Empty(await db.AuditEntries.AsNoTracking().ToListAsync());
    }

    private static List<JsonElement> ParseChanges(string? changes)
    {
        Assert.False(string.IsNullOrWhiteSpace(changes));
        using var document = JsonDocument.Parse(changes!);
        return document.RootElement.EnumerateArray().Select(element => element.Clone()).ToList();
    }
}
