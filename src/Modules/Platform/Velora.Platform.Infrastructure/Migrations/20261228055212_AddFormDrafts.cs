using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Platform.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddFormDrafts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "form_drafts",
                schema: "platform",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    key = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    schema_version = table.Column<int>(type: "integer", nullable: false),
                    revision = table.Column<int>(type: "integer", nullable: false),
                    payload = table.Column<string>(type: "jsonb", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_form_drafts", x => x.id);
                    table.CheckConstraint("ck_form_drafts_payload_length", "length(payload::text) BETWEEN 2 AND 20000");
                    table.CheckConstraint("ck_form_drafts_schema_version", "schema_version BETWEEN 1 AND 100");
                });

            migrationBuilder.CreateIndex(
                name: "ix_form_drafts_expires_at",
                schema: "platform",
                table: "form_drafts",
                column: "expires_at");

            migrationBuilder.CreateIndex(
                name: "ux_form_drafts_owner_key",
                schema: "platform",
                table: "form_drafts",
                columns: new[] { "owner_user_id", "key" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "form_drafts",
                schema: "platform");
        }
    }
}
