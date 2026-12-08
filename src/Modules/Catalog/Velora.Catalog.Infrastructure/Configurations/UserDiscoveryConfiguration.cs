using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class UserDiscoveryConfiguration : IEntityTypeConfiguration<UserCollectionEntity>
{
    public void Configure(EntityTypeBuilder<UserCollectionEntity> builder)
    {
        builder.ToTable("user_collections", "catalog");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(80).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.HasIndex(x => x.UserId).HasDatabaseName("ix_user_collections_user_id");
        builder.HasIndex(x => new { x.UserId, x.Name }).IsUnique().HasDatabaseName("ux_user_collections_user_name");
    }
}

public sealed class UserCollectionVehicleConfiguration : IEntityTypeConfiguration<UserCollectionVehicleEntity>
{
    public void Configure(EntityTypeBuilder<UserCollectionVehicleEntity> builder)
    {
        builder.ToTable("user_collection_vehicles", "catalog");
        builder.HasKey(x => new { x.CollectionId, x.VehicleId });
        builder.Property(x => x.CollectionId).HasColumnName("collection_id").IsRequired();
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(120).IsRequired();
        builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(2000);
        builder.Property(x => x.AddedAt).HasColumnName("added_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.HasIndex(x => x.VehicleId).HasDatabaseName("ix_user_collection_vehicles_vehicle_id");
    }
}

public sealed class UserSavedSearchConfiguration : IEntityTypeConfiguration<UserSavedSearchEntity>
{
    public void Configure(EntityTypeBuilder<UserSavedSearchEntity> builder)
    {
        builder.ToTable("user_saved_searches", "catalog");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(80).IsRequired();
        builder.Property(x => x.ParamsJson).HasColumnName("params").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.HasIndex(x => x.UserId).HasDatabaseName("ix_user_saved_searches_user_id");
    }
}
