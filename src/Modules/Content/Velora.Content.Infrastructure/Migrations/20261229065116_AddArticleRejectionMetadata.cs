using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Content.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddArticleRejectionMetadata : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "rejected_at",
                schema: "content",
                table: "articles",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "rejected_by",
                schema: "content",
                table: "articles",
                type: "character varying(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "rejection_reason",
                schema: "content",
                table: "articles",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "rejected_at",
                schema: "content",
                table: "articles");

            migrationBuilder.DropColumn(
                name: "rejected_by",
                schema: "content",
                table: "articles");

            migrationBuilder.DropColumn(
                name: "rejection_reason",
                schema: "content",
                table: "articles");
        }
    }
}
