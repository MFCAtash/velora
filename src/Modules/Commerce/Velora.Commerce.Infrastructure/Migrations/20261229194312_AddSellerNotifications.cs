using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Commerce.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSellerNotifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "seller_notifications",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    submission_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reference = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    decision = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    event_type = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    title = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: false),
                    body = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    is_read = table.Column<bool>(type: "boolean", nullable: false),
                    read_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_seller_notifications", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_seller_notifications_owner",
                schema: "commerce",
                table: "seller_notifications",
                columns: new[] { "owner_user_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "ix_seller_notifications_unread",
                schema: "commerce",
                table: "seller_notifications",
                columns: new[] { "owner_user_id", "is_read" });

            migrationBuilder.CreateIndex(
                name: "ux_seller_notifications_submission_event",
                schema: "commerce",
                table: "seller_notifications",
                columns: new[] { "submission_id", "event_type" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "seller_notifications",
                schema: "commerce");
        }
    }
}
