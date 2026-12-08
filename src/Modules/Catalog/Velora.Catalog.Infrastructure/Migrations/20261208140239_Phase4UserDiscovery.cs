using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Phase4UserDiscovery : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "user_collection_vehicles",
                schema: "catalog",
                columns: table => new
                {
                    collection_id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_id = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    note = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    added_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_collection_vehicles", x => new { x.collection_id, x.vehicle_id });
                });

            migrationBuilder.CreateTable(
                name: "user_collections",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_collections", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "user_saved_searches",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    @params = table.Column<string>(name: "params", type: "jsonb", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_saved_searches", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_user_collection_vehicles_vehicle_id",
                schema: "catalog",
                table: "user_collection_vehicles",
                column: "vehicle_id");

            migrationBuilder.CreateIndex(
                name: "ix_user_collections_user_id",
                schema: "catalog",
                table: "user_collections",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ux_user_collections_user_name",
                schema: "catalog",
                table: "user_collections",
                columns: new[] { "user_id", "name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_user_saved_searches_user_id",
                schema: "catalog",
                table: "user_saved_searches",
                column: "user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "user_collection_vehicles",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "user_collections",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "user_saved_searches",
                schema: "catalog");
        }
    }
}
