using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.Catalog.Infrastructure.Search;

/// <summary>
/// Aggregate-only no-result metric: one row per normalized query with a lifetime count. Stores
/// no user id, IP, session or free-form event log, so it cannot become a behavioural profile
/// (privacy-by-design, ADR-016). Only staff with Catalog:read can read the aggregate.
/// </summary>
public sealed class SearchNoResultAggregate
{
    public const int MaxQueryHashLength = 64;
    public const int MaxQueryTextLength = 160;

    public string QueryHash { get; set; } = string.Empty;

    public string QueryText { get; set; } = string.Empty;

    public long Count { get; set; }

    public DateTimeOffset FirstSeenAt { get; set; }

    public DateTimeOffset LastSeenAt { get; set; }
}

public sealed class SearchNoResultAggregateConfiguration : IEntityTypeConfiguration<SearchNoResultAggregate>
{
    public void Configure(EntityTypeBuilder<SearchNoResultAggregate> builder)
    {
        builder.ToTable("search_no_result_aggregates", "catalog");
        builder.HasKey(x => x.QueryHash);
        builder.Property(x => x.QueryHash).HasColumnName("query_hash").HasMaxLength(SearchNoResultAggregate.MaxQueryHashLength).IsRequired();
        builder.Property(x => x.QueryText).HasColumnName("query_text").HasMaxLength(SearchNoResultAggregate.MaxQueryTextLength).IsRequired();
        builder.Property(x => x.Count).HasColumnName("count").IsRequired();
        builder.Property(x => x.FirstSeenAt).HasColumnName("first_seen_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.LastSeenAt).HasColumnName("last_seen_at").HasColumnType("timestamptz").IsRequired();
        builder.HasIndex(x => x.Count).HasDatabaseName("ix_search_no_result_aggregates_count");
    }
}
