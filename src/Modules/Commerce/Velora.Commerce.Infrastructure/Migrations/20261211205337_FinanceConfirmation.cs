using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Commerce.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class FinanceConfirmation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "bank_transfer_reference",
                schema: "commerce",
                table: "quotations",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "finance_bank_name",
                schema: "commerce",
                table: "quotations",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "finance_confirmed_amount",
                schema: "commerce",
                table: "quotations",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "finance_confirmed_at",
                schema: "commerce",
                table: "quotations",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "finance_confirmed_by",
                schema: "commerce",
                table: "quotations",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "finance_confirmed_by_user_id",
                schema: "commerce",
                table: "quotations",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "finance_confirmed_currency",
                schema: "commerce",
                table: "quotations",
                type: "character varying(3)",
                maxLength: 3,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "finance_notes",
                schema: "commerce",
                table: "quotations",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "finance_paid_at",
                schema: "commerce",
                table: "quotations",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "finance_proof_asset_id",
                schema: "commerce",
                table: "quotations",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "finance_proof_url",
                schema: "commerce",
                table: "quotations",
                type: "character varying(2048)",
                maxLength: 2048,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "finance_sender_name",
                schema: "commerce",
                table: "quotations",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "assigned_to",
                schema: "commerce",
                table: "purchase_requests",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "follow_up_at",
                schema: "commerce",
                table: "purchase_requests",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "lost_reason",
                schema: "commerce",
                table: "purchase_requests",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ux_quotations_bank_transfer_reference",
                schema: "commerce",
                table: "quotations",
                column: "bank_transfer_reference",
                unique: true,
                filter: "bank_transfer_reference IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ux_quotations_bank_transfer_reference",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "bank_transfer_reference",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_bank_name",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_confirmed_amount",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_confirmed_at",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_confirmed_by",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_confirmed_by_user_id",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_confirmed_currency",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_notes",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_paid_at",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_proof_asset_id",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_proof_url",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "finance_sender_name",
                schema: "commerce",
                table: "quotations");

            migrationBuilder.DropColumn(
                name: "assigned_to",
                schema: "commerce",
                table: "purchase_requests");

            migrationBuilder.DropColumn(
                name: "follow_up_at",
                schema: "commerce",
                table: "purchase_requests");

            migrationBuilder.DropColumn(
                name: "lost_reason",
                schema: "commerce",
                table: "purchase_requests");
        }
    }
}
