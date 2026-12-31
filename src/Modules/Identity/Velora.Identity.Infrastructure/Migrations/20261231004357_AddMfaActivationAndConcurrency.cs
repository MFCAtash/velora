using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMfaActivationAndConcurrency : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "activated_at",
                schema: "identity",
                table: "user_mfa_factors",
                type: "timestamptz",
                nullable: true);

            // Backfill: factors enrolled before this migration were treated as active immediately.
            migrationBuilder.Sql(
                "UPDATE identity.user_mfa_factors SET activated_at = now() WHERE activated_at IS NULL;");

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                schema: "identity",
                table: "sessions",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "activated_at",
                schema: "identity",
                table: "user_mfa_factors");

            migrationBuilder.DropColumn(
                name: "xmin",
                schema: "identity",
                table: "sessions");
        }
    }
}
