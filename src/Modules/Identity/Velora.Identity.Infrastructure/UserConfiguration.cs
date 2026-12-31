using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>EF `identity.users` + owned tables. Domain `User` mapped directly; no price/PII/secret in clear.</summary>
public sealed class EmailConverter : ValueConverter<Email, string>
{
    public EmailConverter() : base(v => v.Value, v => Email.Create(v)) { }
}

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("users", "identity");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        // Email value object -> normalized string; never logged.
        builder.Property(x => x.Email)
            .HasColumnName("email")
            .HasMaxLength(320)
            .IsRequired()
            .HasConversion(new EmailConverter());
        builder.HasIndex(x => x.Email).IsUnique().HasDatabaseName("ux_users_email");

        builder.Property(x => x.PasswordHash).HasColumnName("password_hash").HasMaxLength(512);
        builder.Property(x => x.Status).HasColumnName("user_status").HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.EmailVerified).HasColumnName("email_verified").IsRequired();
        builder.Property(x => x.ProfileLevel).HasColumnName("profile_level").HasConversion<string>().HasMaxLength(8).IsRequired();
        builder.Property(x => x.DisplayName).HasColumnName("display_name").HasMaxLength(160).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.FailedLoginAttempts).HasColumnName("failed_login_attempts").IsRequired();
        builder.Property(x => x.LockedUntil).HasColumnName("locked_until").HasColumnType("timestamptz");
        builder.Property(x => x.SecurityStamp).HasColumnName("security_stamp").HasMaxLength(128);

        // Roles list <-> JSONB; `Roles` read-only navigation ignored.
        var rolesConverter = new ValueConverter<List<string>, string>(
            v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
            v => JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>());
        var rolesComparer = new ValueComparer<List<string>>(
            (a, b) => (a ?? new()).SequenceEqual(b ?? new()),
            v => v == null ? 0 : v.Aggregate(0, (h, s) => HashCode.Combine(h, s.GetHashCode())),
            v => v == null ? new List<string>() : v.ToList());
        builder.Property<List<string>>("_roles")
            .HasColumnName("roles").HasColumnType("jsonb").IsRequired()
            .HasConversion(rolesConverter, rolesComparer);
        builder.Ignore(x => x.Roles);

        // Consents -> owned table `identity.user_consents`.
        builder.OwnsMany<Consent>("_consents", c =>
        {
            c.ToTable("user_consents", "identity");
            c.WithOwner().HasForeignKey("user_id");
            c.Property(p => p.Type).HasColumnName("type").HasMaxLength(64).IsRequired();
            c.Property(p => p.Version).HasColumnName("version").HasMaxLength(64).IsRequired();
            c.Property(p => p.Granted).HasColumnName("granted").IsRequired();
            c.Property(p => p.At).HasColumnName("at").HasColumnType("timestamptz").IsRequired();
            c.HasKey("user_id", "Type");
        });
        builder.Ignore(x => x.Consents); builder.Navigation("_consents").UsePropertyAccessMode(PropertyAccessMode.Field);

        // MFA factors -> owned table `identity.user_mfa_factors`. ProtectedSecret never logged; recovery hashed.
        builder.OwnsMany<MfaFactor>("_mfaFactors", m =>
        {
            m.ToTable("user_mfa_factors", "identity");
            m.WithOwner().HasForeignKey("user_id");
            m.Property(p => p.Type).HasColumnName("type").HasConversion<string>().HasMaxLength(32).IsRequired();
            m.Property(p => p.Label).HasColumnName("label").HasMaxLength(128).IsRequired();
            m.Property(p => p.ProtectedSecret).HasColumnName("protected_secret").HasMaxLength(1024).IsRequired();
            var recConverter = new ValueConverter<IReadOnlyList<string>, string>(
                v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                v => JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>());
            m.Property(p => p.RecoveryCodeHashes).HasColumnName("recovery_code_hashes").HasColumnType("jsonb").IsRequired().HasConversion(recConverter);
            m.Property(p => p.ActivatedAt).HasColumnName("activated_at").HasColumnType("timestamptz");
            m.HasKey("user_id", "Type", "Label");
        });
        builder.Ignore(x => x.MfaFactors); builder.Navigation("_mfaFactors").UsePropertyAccessMode(PropertyAccessMode.Field);

        // PII minimize + no PII logging + retention + export/delete handled at service; no extra mapping.
        builder.Ignore(x => x.IsStaff);
        builder.Ignore(x => x.MfaEnabled);
    }
}
