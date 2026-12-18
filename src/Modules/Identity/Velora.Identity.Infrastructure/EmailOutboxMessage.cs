using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// Durable email outbox row (`identity.email_outbox`). The rendered body is protected at rest and
/// cleared once the message is sent or dead-lettered, so tokens do not linger in the table.
/// </summary>
public sealed class EmailOutboxMessage
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public string ToEmail { get; set; } = string.Empty;

    public string Subject { get; set; } = string.Empty;

    /// <summary>Data-Protection-protected JSON payload (`text`, optional `html`).</summary>
    public string ProtectedBody { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public int Attempts { get; set; }

    public DateTimeOffset? NextAttemptAt { get; set; }

    public DateTimeOffset? SentAt { get; set; }

    public DateTimeOffset? DeadLetteredAt { get; set; }

    public string? LastError { get; set; }

    /// <summary>Lease expiry for the worker that claimed this row. Null = claimable.</summary>
    public DateTimeOffset? LockedUntil { get; set; }

    /// <summary>Opaque worker identity (process id + random suffix); no PII.</summary>
    public string? LockedBy { get; set; }
}

public sealed class EmailOutboxMessageConfiguration : IEntityTypeConfiguration<EmailOutboxMessage>
{
    public void Configure(EntityTypeBuilder<EmailOutboxMessage> builder)
    {
        builder.ToTable("email_outbox", "identity");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ToEmail).HasColumnName("to_email").HasMaxLength(320).IsRequired();
        builder.Property(x => x.Subject).HasColumnName("subject").HasMaxLength(256).IsRequired();
        builder.Property(x => x.ProtectedBody).HasColumnName("protected_body").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.Attempts).HasColumnName("attempts").HasDefaultValue(0).IsRequired();
        builder.Property(x => x.NextAttemptAt).HasColumnName("next_attempt_at").HasColumnType("timestamptz");
        builder.Property(x => x.SentAt).HasColumnName("sent_at").HasColumnType("timestamptz");
        builder.Property(x => x.DeadLetteredAt).HasColumnName("dead_lettered_at").HasColumnType("timestamptz");
        builder.Property(x => x.LastError).HasColumnName("last_error").HasMaxLength(1000);
        builder.Property(x => x.LockedUntil).HasColumnName("locked_until").HasColumnType("timestamptz");
        builder.Property(x => x.LockedBy).HasColumnName("locked_by").HasMaxLength(64);

        builder.HasIndex(x => x.CreatedAt)
            .HasDatabaseName("ix_email_outbox_pending")
            .HasFilter("sent_at IS NULL AND dead_lettered_at IS NULL");

        builder.HasIndex(x => x.DeadLetteredAt)
            .HasDatabaseName("ix_email_outbox_dead_lettered")
            .HasFilter("dead_lettered_at IS NOT NULL");
    }
}
