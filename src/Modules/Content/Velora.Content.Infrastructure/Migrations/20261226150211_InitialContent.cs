using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Content.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InitialContent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "content");

            migrationBuilder.CreateTable(
                name: "articles",
                schema: "content",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "Draft"),
                    version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    author_id = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    updated_by = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    scheduled_publish_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    published_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_articles", x => x.id);
                    table.CheckConstraint("ck_articles_version_positive", "version > 0");
                });

            migrationBuilder.CreateTable(
                name: "article_publications",
                schema: "content",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    article_id = table.Column<Guid>(type: "uuid", nullable: false),
                    locale = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false),
                    published_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    published_by = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_article_publications", x => x.id);
                    table.CheckConstraint("ck_article_publications_version_positive", "version > 0");
                    table.ForeignKey(
                        name: "FK_article_publications_articles_article_id",
                        column: x => x.article_id,
                        principalSchema: "content",
                        principalTable: "articles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "article_revisions",
                schema: "content",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    article_id = table.Column<Guid>(type: "uuid", nullable: false),
                    revision_number = table.Column<int>(type: "integer", nullable: false),
                    snapshot = table.Column<string>(type: "jsonb", nullable: false, defaultValue: "{}"),
                    change_summary = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    edited_by = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_article_revisions", x => x.id);
                    table.ForeignKey(
                        name: "FK_article_revisions_articles_article_id",
                        column: x => x.article_id,
                        principalSchema: "content",
                        principalTable: "articles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "article_translations",
                schema: "content",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    article_id = table.Column<Guid>(type: "uuid", nullable: false),
                    locale = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    slug = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: false),
                    title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    summary = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    blocks = table.Column<string>(type: "jsonb", nullable: false, defaultValue: "[]")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_article_translations", x => x.id);
                    table.ForeignKey(
                        name: "FK_article_translations_articles_article_id",
                        column: x => x.article_id,
                        principalSchema: "content",
                        principalTable: "articles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_article_publications_article_locale",
                schema: "content",
                table: "article_publications",
                columns: new[] { "article_id", "locale" });

            migrationBuilder.CreateIndex(
                name: "ix_article_publications_published_at",
                schema: "content",
                table: "article_publications",
                column: "published_at");

            migrationBuilder.CreateIndex(
                name: "ux_article_revisions_article_revision",
                schema: "content",
                table: "article_revisions",
                columns: new[] { "article_id", "revision_number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_article_translations_article_id",
                schema: "content",
                table: "article_translations",
                column: "article_id");

            migrationBuilder.CreateIndex(
                name: "ux_article_translations_locale_slug",
                schema: "content",
                table: "article_translations",
                columns: new[] { "locale", "slug" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_articles_published_at",
                schema: "content",
                table: "articles",
                column: "published_at");

            migrationBuilder.CreateIndex(
                name: "ix_articles_status_scheduled_at",
                schema: "content",
                table: "articles",
                columns: new[] { "status", "scheduled_publish_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "article_publications",
                schema: "content");

            migrationBuilder.DropTable(
                name: "article_revisions",
                schema: "content");

            migrationBuilder.DropTable(
                name: "article_translations",
                schema: "content");

            migrationBuilder.DropTable(
                name: "articles",
                schema: "content");
        }
    }
}
