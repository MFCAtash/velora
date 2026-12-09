using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Commerce.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Phase6Mvp0Sales : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "purchase_requests",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    vehicle_id = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    customer_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    customer_email = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: false),
                    customer_phone = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    note = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_purchase_requests", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "crm_activities",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    purchase_request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    type = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    actor = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    summary = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_crm_activities", x => x.id);
                    table.ForeignKey(
                        name: "FK_crm_activities_purchase_requests_purchase_request_id",
                        column: x => x.purchase_request_id,
                        principalSchema: "commerce",
                        principalTable: "purchase_requests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "quotations",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    purchase_request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    reference = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    snapshot_json = table.Column<string>(type: "jsonb", nullable: false),
                    content_sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    responded_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    created_by = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    responded_by = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_quotations", x => x.id);
                    table.ForeignKey(
                        name: "FK_quotations_purchase_requests_purchase_request_id",
                        column: x => x.purchase_request_id,
                        principalSchema: "commerce",
                        principalTable: "purchase_requests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_crm_activities_purchase_request",
                schema: "commerce",
                table: "crm_activities",
                column: "purchase_request_id");

            migrationBuilder.CreateIndex(
                name: "ix_purchase_requests_owner",
                schema: "commerce",
                table: "purchase_requests",
                column: "owner_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_purchase_requests_status",
                schema: "commerce",
                table: "purchase_requests",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_purchase_requests_vehicle",
                schema: "commerce",
                table: "purchase_requests",
                column: "vehicle_id");

            migrationBuilder.CreateIndex(
                name: "ix_quotations_owner",
                schema: "commerce",
                table: "quotations",
                column: "owner_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_quotations_purchase_request",
                schema: "commerce",
                table: "quotations",
                column: "purchase_request_id");

            migrationBuilder.CreateIndex(
                name: "ix_quotations_status",
                schema: "commerce",
                table: "quotations",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ux_quotations_reference",
                schema: "commerce",
                table: "quotations",
                column: "reference",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "crm_activities",
                schema: "commerce");

            migrationBuilder.DropTable(
                name: "quotations",
                schema: "commerce");

            migrationBuilder.DropTable(
                name: "purchase_requests",
                schema: "commerce");
        }
    }
}
