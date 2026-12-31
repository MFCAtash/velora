using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Commerce.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMvp1PaymentIntents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "payment_intents",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    quotation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    provider = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    provider_payment_id = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    checkout_url = table.Column<string>(type: "character varying(2048)", maxLength: 2048, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    paid_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    failure_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    refunded_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    refund_reference = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    disputed_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    dispute_note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_payment_intents", x => x.id);
                    table.ForeignKey(
                        name: "FK_payment_intents_quotations_quotation_id",
                        column: x => x.quotation_id,
                        principalSchema: "commerce",
                        principalTable: "quotations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "payment_webhook_receipts",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    provider = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    provider_event_id = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    event_type = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    payment_intent_id = table.Column<Guid>(type: "uuid", nullable: true),
                    outcome = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    received_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    processed_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_payment_webhook_receipts", x => x.id);
                    table.ForeignKey(
                        name: "FK_payment_webhook_receipts_payment_intents_payment_intent_id",
                        column: x => x.payment_intent_id,
                        principalSchema: "commerce",
                        principalTable: "payment_intents",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_payment_intents_owner",
                schema: "commerce",
                table: "payment_intents",
                column: "owner_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_payment_intents_quotation",
                schema: "commerce",
                table: "payment_intents",
                column: "quotation_id");

            migrationBuilder.CreateIndex(
                name: "ix_payment_intents_status",
                schema: "commerce",
                table: "payment_intents",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ux_payment_intents_active",
                schema: "commerce",
                table: "payment_intents",
                columns: new[] { "quotation_id", "kind" },
                unique: true,
                filter: "status IN ('Pending', 'Paid', 'Disputed')");

            migrationBuilder.CreateIndex(
                name: "ux_payment_intents_provider_payment",
                schema: "commerce",
                table: "payment_intents",
                columns: new[] { "provider", "provider_payment_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_payment_webhook_receipts_intent",
                schema: "commerce",
                table: "payment_webhook_receipts",
                column: "payment_intent_id");

            migrationBuilder.CreateIndex(
                name: "ux_payment_webhook_receipts_event",
                schema: "commerce",
                table: "payment_webhook_receipts",
                columns: new[] { "provider", "provider_event_id" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "payment_webhook_receipts",
                schema: "commerce");

            migrationBuilder.DropTable(
                name: "payment_intents",
                schema: "commerce");
        }
    }
}
