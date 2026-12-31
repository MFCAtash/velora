using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Commerce.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCommerceConcurrencyTokens : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                schema: "commerce",
                table: "seller_submission_photo_uploads",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                schema: "commerce",
                table: "quotations",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                schema: "commerce",
                table: "purchase_requests",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                schema: "commerce",
                table: "payment_intents",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "xmin",
                schema: "commerce",
                table: "seller_submission_photo_uploads");

            migrationBuilder.DropColumn(
                name: "xmin",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "xmin",
                schema: "commerce",
                table: "purchase_requests");

            migrationBuilder.DropColumn(
                name: "xmin",
                schema: "commerce",
                table: "payment_intents");
        }
    }
}
