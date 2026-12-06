using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Commerce.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InitialCommerce : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "commerce");

            migrationBuilder.CreateTable(
                name: "listings",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    reference = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    vehicle_id = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    legal_approved = table.Column<bool>(type: "boolean", nullable: false),
                    legal_approved_by = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    legal_approved_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    notes = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    markets = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_listings", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "price_book",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vehicle_id = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    variant = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    base_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    market_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    estimated_landed_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    final_price_usd = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    is_estimated = table.Column<bool>(type: "boolean", nullable: false),
                    sellable = table.Column<bool>(type: "boolean", nullable: false),
                    verified = table.Column<bool>(type: "boolean", nullable: false),
                    verified_by = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    source = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    price_updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    recorded_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    costs = table.Column<string>(type: "jsonb", nullable: false),
                    fx = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_price_book", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "listing_images",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    file = table.Column<string>(type: "character varying(2048)", maxLength: 2048, nullable: false),
                    original_name = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    angle = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    source = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    license = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    verified = table.Column<bool>(type: "boolean", nullable: false),
                    verified_by = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    listing_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_listing_images", x => x.id);
                    table.ForeignKey(
                        name: "FK_listing_images_listings_listing_id",
                        column: x => x.listing_id,
                        principalSchema: "commerce",
                        principalTable: "listings",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "listing_prices",
                schema: "commerce",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    listing_id = table.Column<Guid>(type: "uuid", nullable: false),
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
                    variants = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_listing_prices", x => x.id);
                    table.ForeignKey(
                        name: "FK_listing_prices_listings_listing_id",
                        column: x => x.listing_id,
                        principalSchema: "commerce",
                        principalTable: "listings",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_listing_images_listing",
                schema: "commerce",
                table: "listing_images",
                column: "listing_id");

            migrationBuilder.CreateIndex(
                name: "ux_listing_prices_listing",
                schema: "commerce",
                table: "listing_prices",
                column: "listing_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_listings_status",
                schema: "commerce",
                table: "listings",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ux_listings_reference",
                schema: "commerce",
                table: "listings",
                column: "reference",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_listings_vehicle",
                schema: "commerce",
                table: "listings",
                column: "vehicle_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_price_book_recorded_at",
                schema: "commerce",
                table: "price_book",
                column: "recorded_at");

            migrationBuilder.CreateIndex(
                name: "ix_price_book_vehicle",
                schema: "commerce",
                table: "price_book",
                column: "vehicle_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "listing_images",
                schema: "commerce");

            migrationBuilder.DropTable(
                name: "listing_prices",
                schema: "commerce");

            migrationBuilder.DropTable(
                name: "price_book",
                schema: "commerce");

            migrationBuilder.DropTable(
                name: "listings",
                schema: "commerce");
        }
    }
}
