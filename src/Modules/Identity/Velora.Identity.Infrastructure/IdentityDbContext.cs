using Microsoft.EntityFrameworkCore;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>EF Core `identity` schema (P4). Durable sessions + one-time tokens + (mapped) users.</summary>
public sealed class IdentityDbContext(DbContextOptions<IdentityDbContext> options) : DbContext(options)
{
    public DbSet<Session> Sessions => Set<Session>();

    public DbSet<OneTimeTokenEntity> OneTimeTokens => Set<OneTimeTokenEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema("identity");

        modelBuilder.Entity<Session>(b =>
        {
            b.ToTable("sessions", "identity");
            b.HasKey(x => x.Id);
            b.Property(x => x.Id).HasColumnName("id");
            b.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
            b.Property(x => x.TokenHash).HasColumnName("token_hash").HasMaxLength(256).IsRequired();
            b.Property(x => x.RefreshTokenHash).HasColumnName("refresh_token_hash").HasMaxLength(256).IsRequired();
            b.Property(x => x.SecurityStamp).HasColumnName("security_stamp").HasMaxLength(128).IsRequired();
            b.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
            b.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
            b.Property(x => x.RefreshExpiresAt).HasColumnName("refresh_expires_at").HasColumnType("timestamptz").IsRequired();
            b.Property(x => x.RevokedAt).HasColumnName("revoked_at").HasColumnType("timestamptz");
            b.Property(x => x.Device).HasColumnName("device").HasMaxLength(256);
            b.HasIndex(x => x.TokenHash).IsUnique().HasDatabaseName("ux_sessions_token_hash");
            b.HasIndex(x => x.RefreshTokenHash).IsUnique().HasDatabaseName("ux_sessions_refresh_token_hash");
            b.HasIndex(x => x.UserId).HasDatabaseName("ix_sessions_user_id");
        });

        modelBuilder.Entity<OneTimeTokenEntity>(b =>
        {
            b.ToTable("one_time_tokens", "identity");
            b.HasKey(x => x.Id);
            b.Property(x => x.Id).HasColumnName("id").UseIdentityAlwaysColumn();
            b.Property(x => x.Purpose).HasColumnName("purpose").HasMaxLength(64).IsRequired();
            b.Property(x => x.TokenHash).HasColumnName("token_hash").HasMaxLength(256).IsRequired();
            b.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
            b.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
            b.Property(x => x.UsedAt).HasColumnName("used_at").HasColumnType("timestamptz");
            b.HasIndex(x => new { x.Purpose, x.TokenHash }).IsUnique().HasDatabaseName("ux_one_time_tokens_purpose_hash");
            b.HasIndex(x => x.UserId).HasDatabaseName("ix_one_time_tokens_user_id");
        });

        base.OnModelCreating(modelBuilder);
    }
}

/// <summary>Hashed single-use token; raw token never stored.</summary>
public sealed class OneTimeTokenEntity
{
    public long Id { get; set; }

    public string Purpose { get; set; } = string.Empty;

    public string TokenHash { get; set; } = string.Empty;

    public Guid UserId { get; set; }

    public DateTimeOffset ExpiresAt { get; set; }

    public DateTimeOffset? UsedAt { get; set; }
}
