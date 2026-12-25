using Velora.BuildingBlocks.Infrastructure.Audit;

namespace Velora.UnitTests.Auditing;

public sealed class AuditHashChainTests
{
    private static AuditEntry NewEntry() => new()
    {
        OccurredAt = new DateTimeOffset(2026, 1, 1, 12, 0, 0, TimeSpan.Zero),
        Category = AuditLogCategories.Change,
        Module = "Catalog",
        ActorUserId = Guid.Parse("11111111-1111-1111-1111-111111111111"),
        ActorLabel = null,
        Action = "update",
        Resource = "Vehicle",
        ResourceId = "22222222-2222-2222-2222-222222222222",
        Outcome = "success",
        CorrelationId = "corr-1",
        IpAddress = "127.0.0.1",
        Changes = "[]",
        PreviousHash = "prev",
    };

    [Fact]
    public void Compute_is_deterministic_for_same_fields()
    {
        var entry = NewEntry();

        var first = AuditHashChain.Compute(entry);
        var second = AuditHashChain.Compute(entry);

        Assert.Equal(first, second);
        Assert.Equal(64, first.Length);
    }

    [Fact]
    public void Compute_changes_when_a_field_changes()
    {
        var entry = NewEntry();
        var baseline = AuditHashChain.Compute(entry);

        entry.Action = "delete";

        Assert.NotEqual(baseline, AuditHashChain.Compute(entry));
    }

    [Fact]
    public void Compute_binds_each_row_to_the_previous_hash()
    {
        var entry = NewEntry();
        var baseline = AuditHashChain.Compute(entry);

        entry.PreviousHash = "different-prev";

        Assert.NotEqual(baseline, AuditHashChain.Compute(entry));
    }
}
