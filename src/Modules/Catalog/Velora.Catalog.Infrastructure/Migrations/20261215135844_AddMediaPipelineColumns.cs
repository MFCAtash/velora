using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMediaPipelineColumns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "checksum_sha256",
                schema: "catalog",
                table: "vehicle_media",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "content_type",
                schema: "catalog",
                table: "vehicle_media",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "height",
                schema: "catalog",
                table: "vehicle_media",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "license_expires_at",
                schema: "catalog",
                table: "vehicle_media",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "original_file_name",
                schema: "catalog",
                table: "vehicle_media",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "size_bytes",
                schema: "catalog",
                table: "vehicle_media",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "status",
                schema: "catalog",
                table: "vehicle_media",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Referenced");

            migrationBuilder.AddColumn<int>(
                name: "width",
                schema: "catalog",
                table: "vehicle_media",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "checksum_sha256",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "content_type",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "height",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "license_expires_at",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "original_file_name",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "size_bytes",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "status",
                schema: "catalog",
                table: "vehicle_media");

            migrationBuilder.DropColumn(
                name: "width",
                schema: "catalog",
                table: "vehicle_media");
        }
    }
}
