using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSearchNoResultAggregates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "search_no_result_aggregates",
                schema: "catalog",
                columns: table => new
                {
                    query_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    query_text = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    count = table.Column<long>(type: "bigint", nullable: false),
                    first_seen_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    last_seen_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_search_no_result_aggregates", x => x.query_hash);
                });

            migrationBuilder.CreateIndex(
                name: "ix_search_no_result_aggregates_count",
                schema: "catalog",
                table: "search_no_result_aggregates",
                column: "count");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "search_no_result_aggregates",
                schema: "catalog");
        }
    }
}
