using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class F5BMediaMetadataAndScheduledPublication : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "scheduled_publish_at",
                schema: "catalog",
                table: "vehicles",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "version",
                schema: "catalog",
                table: "vehicles",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "accent_color",
                schema: "catalog",
                table: "vehicle_media",
                type: "character varying(7)",
                maxLength: 7,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "blurhash",
                schema: "catalog",
                table: "vehicle_media",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "exif_removed",
                schema: "catalog",
                table: "vehicle_media",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "variants_json",
                schema: "catalog",
                table: "vehicle_media",
                type: "jsonb",
                nullable: false,
                defaultValue: "{}");

            migrationBuilder.CreateIndex(
                name: "ix_vehicles_scheduled_publish_at",
                schema: "catalog",
                table: "vehicles",
                column: "scheduled_publish_at");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_vehicles_scheduled_publish_at",
                schema: "catalog",
                table: "vehicles");

            migrationBuilder.DropColumn(
                name: "scheduled_publish_at",
                schema: "catalog",
                table: "vehicles");

            migrationBuilder.DropColumn(
                name: "version",
                schema: "catalog",
                table: "vehicles");

            migrationBuilder.DropColumn(
                name: "accent_color",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "blurhash",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "exif_removed",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "variants_json",
                schema: "catalog",
                table: "vehicle_media");
        }
    }
}
