using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCatalogVehicles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vehicles",
                schema: "catalog",
                columns: table => new
                {
                    vehicle_id = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    brand_slug = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: false),
                    brand_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    model_slug = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    model_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    generation = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    generation_year_from = table.Column<int>(type: "integer", nullable: true),
                    trim_slug = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    trim_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    model_year = table.Column<int>(type: "integer", nullable: false),
                    body_type = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    fuel_type = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    transmission = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    drivetrain = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    engine_description = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: true),
                    engine_displacement_cc = table.Column<int>(type: "integer", nullable: true),
                    power_hp = table.Column<int>(type: "integer", nullable: true),
                    torque_nm = table.Column<int>(type: "integer", nullable: true),
                    acceleration_0_100_s = table.Column<decimal>(type: "numeric(8,3)", nullable: true),
                    top_speed_kph = table.Column<int>(type: "integer", nullable: true),
                    availability_status = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    location = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    specs = table.Column<string>(type: "jsonb", nullable: false),
                    provenance = table.Column<string>(type: "jsonb", nullable: false),
                    verification_status = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicles", x => x.vehicle_id);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_media",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    vehicle_id = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    type = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    angle = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    file = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: false),
                    alt = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    credit = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    license = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    source_url = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    verified = table.Column<bool>(type: "boolean", nullable: false),
                    verified_by = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_media", x => x.id);
                    table.ForeignKey(
                        name: "FK_vehicle_media_vehicles_vehicle_id",
                        column: x => x.vehicle_id,
                        principalSchema: "catalog",
                        principalTable: "vehicles",
                        principalColumn: "vehicle_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_media_vehicle_id",
                schema: "catalog",
                table: "vehicle_media",
                column: "vehicle_id");

            migrationBuilder.CreateIndex(
                name: "ix_vehicles_body_type",
                schema: "catalog",
                table: "vehicles",
                column: "body_type");

            migrationBuilder.CreateIndex(
                name: "ix_vehicles_brand_slug",
                schema: "catalog",
                table: "vehicles",
                column: "brand_slug");

            migrationBuilder.CreateIndex(
                name: "ix_vehicles_fuel_type",
                schema: "catalog",
                table: "vehicles",
                column: "fuel_type");

            migrationBuilder.CreateIndex(
                name: "ix_vehicles_model_slug",
                schema: "catalog",
                table: "vehicles",
                column: "model_slug");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_media",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "vehicles",
                schema: "catalog");
        }
    }
}
