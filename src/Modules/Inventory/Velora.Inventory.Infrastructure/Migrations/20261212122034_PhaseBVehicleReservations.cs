using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Inventory.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseBVehicleReservations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vehicle_reservations",
                schema: "inventory",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_id = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    order_id = table.Column<Guid>(type: "uuid", nullable: false),
                    status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    idempotency_key = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_reservations", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_reservations_expires_at",
                schema: "inventory",
                table: "vehicle_reservations",
                column: "expires_at");

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_reservations_order_id",
                schema: "inventory",
                table: "vehicle_reservations",
                column: "order_id");

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_reservations_active_per_vehicle",
                schema: "inventory",
                table: "vehicle_reservations",
                column: "vehicle_id",
                unique: true,
                filter: "status = 'Active'");

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_reservations_idempotency_key",
                schema: "inventory",
                table: "vehicle_reservations",
                column: "idempotency_key",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_reservations",
                schema: "inventory");
        }
    }
}
