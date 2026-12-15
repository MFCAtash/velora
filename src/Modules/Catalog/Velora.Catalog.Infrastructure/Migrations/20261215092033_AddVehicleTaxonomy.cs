using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddVehicleTaxonomy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "trim_year_id",
                schema: "catalog",
                table: "vehicles",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "vehicle_models",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    brand_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    slug = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_models", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_models_brands_brand_id",
                        column: x => x.brand_id,
                        principalSchema: "catalog",
                        principalTable: "brands",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_generations",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    model_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    slug = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    year_from = table.Column<int>(type: "integer", nullable: true),
                    year_to = table.Column<int>(type: "integer", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_generations", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_generations_vehicle_models_model_id",
                        column: x => x.model_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_models",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_trims",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    generation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    slug = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_trims", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_trims_vehicle_generations_generation_id",
                        column: x => x.generation_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_generations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_trim_years",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    trim_id = table.Column<Guid>(type: "uuid", nullable: false),
                    year = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_trim_years", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_trim_years_vehicle_trims_trim_id",
                        column: x => x.trim_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_trims",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_vehicles_trim_year_id",
                schema: "catalog",
                table: "vehicles",
                column: "trim_year_id");

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_generations_model_slug",
                schema: "catalog",
                table: "vehicle_generations",
                columns: new[] { "model_id", "slug" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_models_brand_slug",
                schema: "catalog",
                table: "vehicle_models",
                columns: new[] { "brand_id", "slug" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_trim_years_trim_year",
                schema: "catalog",
                table: "vehicle_trim_years",
                columns: new[] { "trim_id", "year" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_trims_generation_slug",
                schema: "catalog",
                table: "vehicle_trims",
                columns: new[] { "generation_id", "slug" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_vehicles_vehicle_trim_years_trim_year_id",
                schema: "catalog",
                table: "vehicles",
                column: "trim_year_id",
                principalSchema: "catalog",
                principalTable: "vehicle_trim_years",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            // Backfill the normalized taxonomy from the existing flat vehicle columns (B-01).
            // Every statement is idempotent and guarded by the migration history in the SQL artifact.
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.vehicle_models (id, brand_id, name, slug, created_at, updated_at)
                SELECT gen_random_uuid(), b.id, src.model_name, src.model_slug, now(), now()
                FROM (
                    SELECT DISTINCT ON (brand_slug, model_slug) brand_slug, model_slug, model_name
                    FROM catalog.vehicles
                    ORDER BY brand_slug, model_slug, vehicle_id
                ) AS src
                JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
                ON CONFLICT (brand_id, slug) DO NOTHING;
                """);

            migrationBuilder.Sql(
                """
                INSERT INTO catalog.vehicle_generations
                    (id, model_id, name, slug, year_from, year_to, created_at, updated_at)
                SELECT gen_random_uuid(),
                       m.id,
                       btrim(src.generation),
                       btrim(regexp_replace(lower(btrim(src.generation)), '[^a-z0-9]+', '-', 'g'), '-'),
                       src.generation_year_from,
                       NULL,
                       now(),
                       now()
                FROM (
                    SELECT DISTINCT ON (brand_slug, model_slug, generation)
                        brand_slug, model_slug, generation, generation_year_from
                    FROM catalog.vehicles
                    WHERE generation IS NOT NULL AND btrim(generation) <> ''
                    ORDER BY brand_slug, model_slug, generation, vehicle_id
                ) AS src
                JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
                JOIN catalog.vehicle_models AS m ON m.brand_id = b.id AND m.slug = src.model_slug
                ON CONFLICT (model_id, slug) DO NOTHING;
                """);

            migrationBuilder.Sql(
                """
                INSERT INTO catalog.vehicle_trims (id, generation_id, name, slug, created_at, updated_at)
                SELECT gen_random_uuid(),
                       g.id,
                       COALESCE(NULLIF(btrim(src.trim_name), ''), src.trim_slug),
                       src.trim_slug,
                       now(),
                       now()
                FROM (
                    SELECT DISTINCT ON (brand_slug, model_slug, generation, trim_slug)
                        brand_slug, model_slug, generation, trim_slug, trim_name
                    FROM catalog.vehicles
                    WHERE generation IS NOT NULL AND btrim(generation) <> ''
                      AND trim_slug IS NOT NULL AND btrim(trim_slug) <> ''
                    ORDER BY brand_slug, model_slug, generation, trim_slug, vehicle_id
                ) AS src
                JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
                JOIN catalog.vehicle_models AS m ON m.brand_id = b.id AND m.slug = src.model_slug
                JOIN catalog.vehicle_generations AS g
                    ON g.model_id = m.id
                   AND g.slug = btrim(regexp_replace(lower(btrim(src.generation)), '[^a-z0-9]+', '-', 'g'), '-')
                ON CONFLICT (generation_id, slug) DO NOTHING;
                """);

            migrationBuilder.Sql(
                """
                INSERT INTO catalog.vehicle_trim_years (id, trim_id, year, created_at)
                SELECT gen_random_uuid(), t.id, src.model_year, now()
                FROM (
                    SELECT DISTINCT ON (brand_slug, model_slug, generation, trim_slug, model_year)
                        brand_slug, model_slug, generation, trim_slug, model_year
                    FROM catalog.vehicles
                    WHERE generation IS NOT NULL AND btrim(generation) <> ''
                      AND trim_slug IS NOT NULL AND btrim(trim_slug) <> ''
                    ORDER BY brand_slug, model_slug, generation, trim_slug, model_year, vehicle_id
                ) AS src
                JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
                JOIN catalog.vehicle_models AS m ON m.brand_id = b.id AND m.slug = src.model_slug
                JOIN catalog.vehicle_generations AS g
                    ON g.model_id = m.id
                   AND g.slug = btrim(regexp_replace(lower(btrim(src.generation)), '[^a-z0-9]+', '-', 'g'), '-')
                JOIN catalog.vehicle_trims AS t
                    ON t.generation_id = g.id
                   AND t.slug = src.trim_slug
                ON CONFLICT (trim_id, year) DO NOTHING;
                """);

            migrationBuilder.Sql(
                """
                UPDATE catalog.vehicles AS v
                SET trim_year_id = ty.id
                FROM catalog.brands AS b,
                     catalog.vehicle_models AS m,
                     catalog.vehicle_generations AS g,
                     catalog.vehicle_trims AS t,
                     catalog.vehicle_trim_years AS ty
                WHERE b.deleted_at IS NULL
                  AND b.slug = v.brand_slug
                  AND m.brand_id = b.id
                  AND m.slug = v.model_slug
                  AND g.model_id = m.id
                  AND g.slug = btrim(regexp_replace(lower(btrim(v.generation)), '[^a-z0-9]+', '-', 'g'), '-')
                  AND t.generation_id = g.id
                  AND t.slug = v.trim_slug
                  AND ty.trim_id = t.id
                  AND ty.year = v.model_year
                  AND v.trim_year_id IS DISTINCT FROM ty.id;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_vehicles_vehicle_trim_years_trim_year_id",
                schema: "catalog",
                table: "vehicles");

            migrationBuilder.DropTable(
                name: "vehicle_trim_years",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicle_trims",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicle_generations",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicle_models",
                schema: "catalog");

            migrationBuilder.DropIndex(
                name: "ix_vehicles_trim_year_id",
                schema: "catalog",
                table: "vehicles");

            migrationBuilder.DropColumn(
                name: "trim_year_id",
                schema: "catalog",
                table: "vehicles");
        }
    }
}
