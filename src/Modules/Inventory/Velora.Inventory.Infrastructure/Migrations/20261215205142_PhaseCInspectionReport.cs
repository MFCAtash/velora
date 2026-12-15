using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Inventory.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PhaseCInspectionReport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vehicle_inspections",
                schema: "inventory",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_id = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    score = table.Column<int>(type: "integer", nullable: true),
                    inspector_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    inspected_on = table.Column<DateOnly>(type: "date", nullable: false),
                    note = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_inspections", x => x.id);
                    table.CheckConstraint("ck_vehicle_inspections_inspector", "btrim(\"inspector_name\") <> ''");
                    table.CheckConstraint("ck_vehicle_inspections_score", "\"score\" IS NULL OR (\"score\" >= 0 AND \"score\" <= 100)");
                });

            migrationBuilder.CreateTable(
                name: "vehicle_inspection_items",
                schema: "inventory",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    inspection_id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    detail = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_inspection_items", x => x.id);
                    table.CheckConstraint("ck_vehicle_inspection_items_code", "\"code\" IN ('body_paint','tires','glass_mirrors','documents','battery_electrics','interior')");
                    table.CheckConstraint("ck_vehicle_inspection_items_status", "\"status\" IN ('Ok','Watch','Attention')");
                    table.ForeignKey(
                        name: "FK_vehicle_inspection_items_vehicle_inspections_inspection_id",
                        column: x => x.inspection_id,
                        principalSchema: "inventory",
                        principalTable: "vehicle_inspections",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_inspection_items_inspection_id",
                schema: "inventory",
                table: "vehicle_inspection_items",
                column: "inspection_id");

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_inspections_vehicle_id",
                schema: "inventory",
                table: "vehicle_inspections",
                column: "vehicle_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_inspection_items",
                schema: "inventory");

            migrationBuilder.DropTable(
                name: "vehicle_inspections",
                schema: "inventory");
        }
    }
}
