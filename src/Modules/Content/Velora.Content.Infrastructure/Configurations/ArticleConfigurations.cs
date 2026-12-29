using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Infrastructure.Configurations;

public sealed class ArticleConfiguration : IEntityTypeConfiguration<Article>
{
    public void Configure(EntityTypeBuilder<Article> builder)
    {
        builder.ToTable("articles", "content", table =>
        {
            table.HasCheckConstraint("ck_articles_version_positive", "version > 0");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasMaxLength(20)
            .HasDefaultValue(nameof(ArticleStatus.Draft))
            .IsRequired();
        builder.Property(x => x.Version)
            .HasColumnName("version")
            .HasDefaultValue(1)
            .IsConcurrencyToken()
            .IsRequired();
        builder.Property(x => x.AuthorId).HasColumnName("author_id").HasMaxLength(Article.MaxActorLength);
        builder.Property(x => x.UpdatedBy).HasColumnName("updated_by").HasMaxLength(Article.MaxActorLength).IsRequired();
        builder.Property(x => x.ScheduledPublishAt).HasColumnName("scheduled_publish_at").HasColumnType("timestamptz");
        builder.Property(x => x.PublishedAt).HasColumnName("published_at").HasColumnType("timestamptz");
        builder.Property(x => x.RejectionReason)
            .HasColumnName("rejection_reason")
            .HasMaxLength(Article.MaxRejectionReasonLength);
        builder.Property(x => x.RejectedBy).HasColumnName("rejected_by").HasMaxLength(Article.MaxActorLength);
        builder.Property(x => x.RejectedAt).HasColumnName("rejected_at").HasColumnType("timestamptz");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.Status, x.ScheduledPublishAt })
            .HasDatabaseName("ix_articles_status_scheduled_at");
        builder.HasIndex(x => x.PublishedAt).HasDatabaseName("ix_articles_published_at");

        builder.HasMany(x => x.Translations)
            .WithOne()
            .HasForeignKey(t => t.ArticleId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Translations).UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasMany(x => x.Revisions)
            .WithOne()
            .HasForeignKey(r => r.ArticleId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Revisions).UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasMany(x => x.Publications)
            .WithOne()
            .HasForeignKey(p => p.ArticleId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Publications).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class ArticleTranslationConfiguration : IEntityTypeConfiguration<ArticleTranslation>
{
    public void Configure(EntityTypeBuilder<ArticleTranslation> builder)
    {
        builder.ToTable("article_translations", "content");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(x => x.ArticleId).HasColumnName("article_id").IsRequired();
        builder.Property(x => x.Locale).HasColumnName("locale").HasMaxLength(8).IsRequired();
        builder.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(Article.MaxSlugLength).IsRequired();
        builder.Property(x => x.Title).HasColumnName("title").HasMaxLength(Article.MaxTitleLength).IsRequired();
        builder.Property(x => x.Summary).HasColumnName("summary").HasMaxLength(Article.MaxSummaryLength);
        builder.Property(x => x.BlocksJson)
            .HasColumnName("blocks")
            .HasColumnType("jsonb")
            .HasDefaultValue("[]")
            .IsRequired();

        builder.HasIndex(x => new { x.Locale, x.Slug })
            .IsUnique()
            .HasDatabaseName("ux_article_translations_locale_slug");
        builder.HasIndex(x => x.ArticleId).HasDatabaseName("ix_article_translations_article_id");
    }
}

public sealed class ArticleRevisionConfiguration : IEntityTypeConfiguration<ArticleRevision>
{
    public void Configure(EntityTypeBuilder<ArticleRevision> builder)
    {
        builder.ToTable("article_revisions", "content");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(x => x.ArticleId).HasColumnName("article_id").IsRequired();
        builder.Property(x => x.RevisionNumber).HasColumnName("revision_number").IsRequired();
        builder.Property(x => x.SnapshotJson)
            .HasColumnName("snapshot")
            .HasColumnType("jsonb")
            .HasDefaultValue("{}")
            .IsRequired();
        builder.Property(x => x.ChangeSummary)
            .HasColumnName("change_summary")
            .HasMaxLength(Article.MaxChangeSummaryLength)
            .IsRequired();
        builder.Property(x => x.EditedBy).HasColumnName("edited_by").HasMaxLength(Article.MaxActorLength).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.ArticleId, x.RevisionNumber })
            .IsUnique()
            .HasDatabaseName("ux_article_revisions_article_revision");
    }
}

public sealed class ArticlePublicationConfiguration : IEntityTypeConfiguration<ArticlePublication>
{
    public void Configure(EntityTypeBuilder<ArticlePublication> builder)
    {
        builder.ToTable("article_publications", "content", table =>
        {
            table.HasCheckConstraint("ck_article_publications_version_positive", "version > 0");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(x => x.ArticleId).HasColumnName("article_id").IsRequired();
        builder.Property(x => x.Locale).HasColumnName("locale").HasMaxLength(8).IsRequired();
        builder.Property(x => x.Version).HasColumnName("version").IsRequired();
        builder.Property(x => x.PublishedAt).HasColumnName("published_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.PublishedBy).HasColumnName("published_by").HasMaxLength(Article.MaxActorLength).IsRequired();

        builder.HasIndex(x => new { x.ArticleId, x.Locale })
            .HasDatabaseName("ix_article_publications_article_locale");
        builder.HasIndex(x => x.PublishedAt).HasDatabaseName("ix_article_publications_published_at");
    }
}
