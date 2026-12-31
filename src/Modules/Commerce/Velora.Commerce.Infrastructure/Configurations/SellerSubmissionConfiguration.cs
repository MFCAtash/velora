using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Infrastructure.Configurations;

public sealed class SellerSubmissionConfiguration : IEntityTypeConfiguration<SellerSubmission>
{
    public void Configure(EntityTypeBuilder<SellerSubmission> builder)
    {
        builder.ToTable("seller_submissions", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Reference).HasColumnName("reference").HasMaxLength(80).IsRequired();
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(x => x.Make).HasColumnName("make").HasMaxLength(80).IsRequired();
        builder.Property(x => x.Model).HasColumnName("model").HasMaxLength(80).IsRequired();
        builder.Property(x => x.Trim).HasColumnName("trim").HasMaxLength(80);
        builder.Property(x => x.Year).HasColumnName("year").IsRequired();
        builder.Property(x => x.MileageKm).HasColumnName("mileage_km");
        builder.Property(x => x.Vin).HasColumnName("vin").HasMaxLength(17);
        builder.Property(x => x.Color).HasColumnName("color").HasMaxLength(40);
        builder.Property(x => x.BodyType).HasColumnName("body_type").HasMaxLength(30);
        builder.Property(x => x.Transmission).HasColumnName("transmission").HasMaxLength(30);
        builder.Property(x => x.FuelType).HasColumnName("fuel_type").HasMaxLength(30);
        builder.Property(x => x.Location).HasColumnName("location").HasMaxLength(120);
        builder.Property(x => x.Description).HasColumnName("description").HasMaxLength(2000);
        builder.Property(x => x.AskingPrice).HasColumnName("asking_price").HasPrecision(18, 2);
        builder.Property(x => x.Currency).HasColumnName("currency").HasMaxLength(3).IsRequired();
        builder.Property(x => x.SubmittedAt).HasColumnName("submitted_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ReviewedAt).HasColumnName("reviewed_at").HasColumnType("timestamptz");
        builder.Property(x => x.ReviewedBy).HasColumnName("reviewed_by").HasMaxLength(200);
        builder.Property(x => x.ReviewReason).HasColumnName("review_reason").HasMaxLength(500);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.Revision).HasColumnName("revision").IsConcurrencyToken().IsRequired();

        builder.HasIndex(x => x.Reference).IsUnique().HasDatabaseName("ux_seller_submissions_reference");
        builder.HasIndex(x => new { x.OwnerUserId, x.CreatedAt }).HasDatabaseName("ix_seller_submissions_owner");
        builder.HasIndex(x => new { x.Status, x.CreatedAt }).HasDatabaseName("ix_seller_submissions_status");

        builder.HasMany(x => x.Photos)
            .WithOne()
            .HasForeignKey(x => x.SubmissionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Photos)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class SellerSubmissionPhotoConfiguration : IEntityTypeConfiguration<SellerSubmissionPhoto>
{
    public void Configure(EntityTypeBuilder<SellerSubmissionPhoto> builder)
    {
        builder.ToTable("seller_submission_photos", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.SubmissionId).HasColumnName("submission_id").IsRequired();
        builder.Property(x => x.File).HasColumnName("file").HasMaxLength(512).IsRequired();
        builder.Property(x => x.OriginalName).HasColumnName("original_name").HasMaxLength(260).IsRequired();
        builder.Property(x => x.ContentType).HasColumnName("content_type").HasMaxLength(64).IsRequired();
        builder.Property(x => x.SizeBytes).HasColumnName("size_bytes").IsRequired();
        builder.Property(x => x.Width).HasColumnName("width").IsRequired();
        builder.Property(x => x.Height).HasColumnName("height").IsRequired();
        builder.Property(x => x.Slot).HasColumnName("slot").HasMaxLength(32).IsRequired();
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();

        builder.HasIndex(x => x.SubmissionId).HasDatabaseName("ix_seller_submission_photos_submission");
    }
}

public sealed class SellerNotificationConfiguration : IEntityTypeConfiguration<SellerNotification>
{
    public void Configure(EntityTypeBuilder<SellerNotification> builder)
    {
        builder.ToTable("seller_notifications", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id").IsRequired();
        builder.Property(x => x.SubmissionId).HasColumnName("submission_id").IsRequired();
        builder.Property(x => x.Reference).HasColumnName("reference").HasMaxLength(80).IsRequired();
        builder.Property(x => x.Decision).HasColumnName("decision").HasMaxLength(32).IsRequired();
        builder.Property(x => x.Reason).HasColumnName("reason").HasMaxLength(500);
        builder.Property(x => x.EventType).HasColumnName("event_type").HasMaxLength(60).IsRequired();
        builder.Property(x => x.Title).HasColumnName("title").HasMaxLength(240).IsRequired();
        builder.Property(x => x.Body).HasColumnName("body").HasMaxLength(500).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.IsRead).HasColumnName("is_read").IsRequired();
        builder.Property(x => x.ReadAt).HasColumnName("read_at").HasColumnType("timestamptz");

        builder.HasIndex(x => new { x.OwnerUserId, x.CreatedAt })
            .HasDatabaseName("ix_seller_notifications_owner");
        builder.HasIndex(x => new { x.OwnerUserId, x.IsRead })
            .HasDatabaseName("ix_seller_notifications_unread");
        builder.HasIndex(x => new { x.SubmissionId, x.EventType })
            .IsUnique()
            .HasDatabaseName("ux_seller_notifications_submission_event");
    }
}

public sealed class SellerSubmissionPhotoUploadConfiguration : IEntityTypeConfiguration<SellerSubmissionPhotoUpload>
{
    public void Configure(EntityTypeBuilder<SellerSubmissionPhotoUpload> builder)
    {
        builder.ToTable("seller_submission_photo_uploads", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id").IsRequired();
        builder.Property(x => x.File).HasColumnName("file").HasMaxLength(512).IsRequired();
        builder.Property(x => x.OriginalName).HasColumnName("original_name").HasMaxLength(260).IsRequired();
        builder.Property(x => x.ContentType).HasColumnName("content_type").HasMaxLength(64).IsRequired();
        builder.Property(x => x.SizeBytes).HasColumnName("size_bytes").IsRequired();
        builder.Property(x => x.Width).HasColumnName("width").IsRequired();
        builder.Property(x => x.Height).HasColumnName("height").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ClaimedAt).HasColumnName("claimed_at").HasColumnType("timestamptz");
        builder.Property(x => x.SubmissionId).HasColumnName("submission_id");

        builder.HasIndex(x => new { x.OwnerUserId, x.ClaimedAt })
            .HasDatabaseName("ix_seller_photo_uploads_owner");
        builder.HasIndex(x => new { x.ClaimedAt, x.CreatedAt })
            .HasDatabaseName("ix_seller_photo_uploads_cleanup");
        // xmin makes Claim an atomic compare-and-set: two concurrent submissions cannot both
        // claim the same staged photo.
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
    }
}
