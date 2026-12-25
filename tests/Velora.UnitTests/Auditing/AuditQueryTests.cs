using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure.Audit;

namespace Velora.UnitTests.Auditing;

public sealed class AuditQueryTests
{
    private static AuditTestDbContext NewContext() =>
        new(new DbContextOptionsBuilder<AuditTestDbContext>()
            .UseInMemoryDatabase($"audit-query-{Guid.NewGuid():N}")
            .Options);

    private static AuditEntry Entry(string category, string action, DateTimeOffset at, string module = "Identity") => new()
    {
        OccurredAt = at,
        Category = category,
        Module = module,
        ActorUserId = Guid.Parse("11111111-1111-1111-1111-111111111111"),
        Action = action,
        Resource = "User",
        Outcome = "success",
        PreviousHash = string.Empty,
        EventHash = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N"),
    };

    [Fact]
    public async Task Search_filters_by_category_and_orders_newest_first()
    {
        using var db = NewContext();
        var baseTime = new DateTimeOffset(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
        db.AuditEntries.AddRange(
            Entry(AuditLogCategories.Security, "auth.login", baseTime),
            Entry(AuditLogCategories.Change, "update", baseTime.AddMinutes(1), "Catalog"),
            Entry(AuditLogCategories.Security, "auth.logout", baseTime.AddMinutes(2)));
        await db.SaveChangesAsync();

        var page = await new EfAuditQuery<AuditTestDbContext>(db)
            .SearchAsync(new AuditQuery(Category: AuditLogCategories.Security));

        Assert.Equal(2, page.TotalCount);
        Assert.Equal("auth.logout", page.Items[0].Action);
        Assert.Equal("auth.login", page.Items[1].Action);
    }

    [Fact]
    public async Task Search_pages_and_reports_total()
    {
        using var db = NewContext();
        var baseTime = new DateTimeOffset(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
        for (var i = 0; i < 3; i++)
        {
            db.AuditEntries.Add(Entry(AuditLogCategories.Security, $"auth.event-{i}", baseTime.AddMinutes(i)));
        }

        await db.SaveChangesAsync();

        var page = await new EfAuditQuery<AuditTestDbContext>(db)
            .SearchAsync(new AuditQuery(Page: 1, PageSize: 2));

        Assert.Equal(3, page.TotalCount);
        Assert.Equal(2, page.Items.Count);
        Assert.True(page.HasNext);
    }

    [Fact]
    public async Task Search_clamps_invalid_paging()
    {
        using var db = NewContext();
        db.AuditEntries.Add(Entry(AuditLogCategories.Security, "auth.login", DateTimeOffset.UnixEpoch));
        await db.SaveChangesAsync();

        var page = await new EfAuditQuery<AuditTestDbContext>(db)
            .SearchAsync(new AuditQuery(Page: 0, PageSize: 10_000));

        Assert.Equal(1, page.Page);
        Assert.Equal(200, page.PageSize);
    }
}
