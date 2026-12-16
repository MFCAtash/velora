using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddVehicleSearchReadModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vehicle_search_documents",
                schema: "catalog",
                columns: table => new
                {
                    vehicle_id = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    search_text = table.Column<string>(type: "text", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_search_documents", x => x.vehicle_id);
                    table.ForeignKey(
                        name: "FK_vehicle_search_documents_vehicles_vehicle_id",
                        column: x => x.vehicle_id,
                        principalSchema: "catalog",
                        principalTable: "vehicles",
                        principalColumn: "vehicle_id",
                        onDelete: ReferentialAction.Cascade);
                });

            // Trigram index for LIKE substring and the single-token word-similarity typo fallback.
            migrationBuilder.Sql("CREATE EXTENSION IF NOT EXISTS pg_trgm;");
            migrationBuilder.Sql(
                """
                CREATE INDEX IF NOT EXISTS ix_vehicle_search_documents_text_trgm
                ON catalog.vehicle_search_documents
                USING GIN (search_text gin_trgm_ops);
                """);

            // FTS index; the expression must match VehicleSearchSql exactly (simple config).
            migrationBuilder.Sql(
                """
                CREATE INDEX IF NOT EXISTS ix_vehicle_search_documents_text_fts
                ON catalog.vehicle_search_documents
                USING GIN (to_tsvector('simple', search_text));
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_search_documents",
                schema: "catalog");
        }
    }
}
