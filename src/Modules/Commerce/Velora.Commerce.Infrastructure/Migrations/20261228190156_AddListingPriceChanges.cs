using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Commerce.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddListingPriceChanges : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "listing_price_changes",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    listing_id = table.Column<Guid>(type: "uuid", nullable: false),
                    revision = table.Column<int>(type: "integer", nullable: false),
                    base_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    market_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    estimated_landed_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    final_price_usd = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    is_estimated = table.Column<bool>(type: "boolean", nullable: false),
                    sellable = table.Column<bool>(type: "boolean", nullable: false),
                    verified = table.Column<bool>(type: "boolean", nullable: false),
                    verified_by = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    verified_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    source = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    price_updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    destination_country = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: true),
                    fx_rate = table.Column<decimal>(type: "numeric(18,8)", precision: 18, scale: 8, nullable: true),
                    fx_from = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: true),
                    fx_to = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: true),
                    fx_date = table.Column<DateOnly>(type: "date", nullable: true),
                    costs = table.Column<string>(type: "jsonb", nullable: false),
                    variants = table.Column<string>(type: "jsonb", nullable: false),
                    variant = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    requested_by = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    requested_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    requested_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_listing_price_changes", x => x.id);
                    table.ForeignKey(
                        name: "FK_listing_price_changes_listings_listing_id",
                        column: x => x.listing_id,
                        principalSchema: "commerce",
                        principalTable: "listings",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ux_listing_price_changes_listing",
                schema: "commerce",
                table: "listing_price_changes",
                column: "listing_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "listing_price_changes",
                schema: "commerce");
        }
    }
}
