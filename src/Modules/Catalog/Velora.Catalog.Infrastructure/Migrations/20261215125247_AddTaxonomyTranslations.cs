using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddTaxonomyTranslations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vehicle_generation_translations",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    language_code = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    slug = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    generation_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_generation_translations", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_generation_translations_vehicle_generations_generat~",
                        column: x => x.generation_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_generations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_model_translations",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    language_code = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    slug = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    model_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_model_translations", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_model_translations_vehicle_models_model_id",
                        column: x => x.model_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_models",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_trim_translations",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    language_code = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    slug = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    trim_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_trim_translations", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_trim_translations_vehicle_trims_trim_id",
                        column: x => x.trim_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_trims",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_generation_translations_generation_language",
                schema: "catalog",
                table: "vehicle_generation_translations",
                columns: new[] { "generation_id", "language_code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_model_translations_model_language",
                schema: "catalog",
                table: "vehicle_model_translations",
                columns: new[] { "model_id", "language_code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_trim_translations_trim_language",
                schema: "catalog",
                table: "vehicle_trim_translations",
                columns: new[] { "trim_id", "language_code" },
                unique: true);

            // Backfill the English translation from each canonical name/slug (B-04).
            // No Persian names exist in the current data, so no fa rows are invented.
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.vehicle_model_translations (id, model_id, language_code, name, slug)
                SELECT gen_random_uuid(), id, 'en', name, slug
                FROM catalog.vehicle_models
                ON CONFLICT (model_id, language_code) DO NOTHING;

                INSERT INTO catalog.vehicle_generation_translations (id, generation_id, language_code, name, slug)
                SELECT gen_random_uuid(), id, 'en', name, slug
                FROM catalog.vehicle_generations
                ON CONFLICT (generation_id, language_code) DO NOTHING;

                INSERT INTO catalog.vehicle_trim_translations (id, trim_id, language_code, name, slug)
                SELECT gen_random_uuid(), id, 'en', name, slug
                FROM catalog.vehicle_trims
                ON CONFLICT (trim_id, language_code) DO NOTHING;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_generation_translations",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicle_model_translations",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicle_trim_translations",
                schema: "catalog");
        }
    }
}
