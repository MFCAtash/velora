using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Phase4EngagementEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "engagement_events",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    vehicle_id = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    result_count = table.Column<int>(type: "integer", nullable: true),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_engagement_events", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_engagement_events_event_type",
                schema: "catalog",
                table: "engagement_events",
                column: "event_type");

            migrationBuilder.CreateIndex(
                name: "ix_engagement_events_occurred_at",
                schema: "catalog",
                table: "engagement_events",
                column: "occurred_at");

            migrationBuilder.CreateIndex(
                name: "ix_engagement_events_vehicle_id",
                schema: "catalog",
                table: "engagement_events",
                column: "vehicle_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "engagement_events",
                schema: "catalog");
        }
    }
}
