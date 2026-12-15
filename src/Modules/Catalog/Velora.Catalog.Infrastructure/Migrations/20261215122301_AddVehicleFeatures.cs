using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddVehicleFeatures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "feature_categories",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_feature_categories", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "feature_definitions",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_feature_definitions", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "feature_definition_categories",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    feature_definition_id = table.Column<Guid>(type: "uuid", nullable: false),
                    category_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_feature_definition_categories", x => x.id);
                    table.ForeignKey(
                        name: "FK_feature_definition_categories_feature_categories_category_id",
                        column: x => x.category_id,
                        principalSchema: "catalog",
                        principalTable: "feature_categories",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_feature_definition_categories_feature_definitions_feature_d~",
                        column: x => x.feature_definition_id,
                        principalSchema: "catalog",
                        principalTable: "feature_definitions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "trim_year_features",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    trim_year_id = table.Column<Guid>(type: "uuid", nullable: false),
                    feature_definition_id = table.Column<Guid>(type: "uuid", nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    source_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    source_url = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    verification_status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    verified_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_trim_year_features", x => x.id);
                    table.CheckConstraint("ck_trim_year_features_verification", "(\"verification_status\" IN ('Unverified', 'Verified', 'Rejected')) AND ((\"verification_status\" = 'Unverified' AND \"verified_at\" IS NULL) OR (\"verification_status\" IN ('Verified', 'Rejected') AND \"verified_at\" IS NOT NULL AND \"source_name\" IS NOT NULL AND btrim(\"source_name\") <> ''))");
                    table.ForeignKey(
                        name: "FK_trim_year_features_feature_definitions_feature_definition_id",
                        column: x => x.feature_definition_id,
                        principalSchema: "catalog",
                        principalTable: "feature_definitions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_trim_year_features_vehicle_trim_years_trim_year_id",
                        column: x => x.trim_year_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_trim_years",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ux_feature_categories_code",
                schema: "catalog",
                table: "feature_categories",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_feature_definition_categories_category_id",
                schema: "catalog",
                table: "feature_definition_categories",
                column: "category_id");

            migrationBuilder.CreateIndex(
                name: "ux_feature_definition_categories_pair",
                schema: "catalog",
                table: "feature_definition_categories",
                columns: new[] { "feature_definition_id", "category_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_feature_definitions_name",
                schema: "catalog",
                table: "feature_definitions",
                column: "name");

            migrationBuilder.CreateIndex(
                name: "ux_feature_definitions_code",
                schema: "catalog",
                table: "feature_definitions",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_trim_year_features_feature_definition_id",
                schema: "catalog",
                table: "trim_year_features",
                column: "feature_definition_id");

            migrationBuilder.CreateIndex(
                name: "ux_trim_year_features_trim_feature_kind",
                schema: "catalog",
                table: "trim_year_features",
                columns: new[] { "trim_year_id", "feature_definition_id", "kind" },
                unique: true);

            // Seed the fixed B-03 category taxonomy.
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.feature_categories (id, code, name, sort_order, created_at, updated_at)
                VALUES
                    (gen_random_uuid(), 'powertrain', 'Powertrain', 0, now(), now()),
                    (gen_random_uuid(), 'chassis', 'Chassis & suspension', 1, now(), now()),
                    (gen_random_uuid(), 'brakes', 'Brakes', 2, now(), now()),
                    (gen_random_uuid(), 'dynamics', 'Driving dynamics', 3, now(), now()),
                    (gen_random_uuid(), 'safety', 'Safety', 4, now(), now()),
                    (gen_random_uuid(), 'assistance', 'Driver assistance', 5, now(), now()),
                    (gen_random_uuid(), 'infotainment', 'Infotainment', 6, now(), now()),
                    (gen_random_uuid(), 'connectivity', 'Connectivity', 7, now(), now()),
                    (gen_random_uuid(), 'comfort', 'Comfort & climate', 8, now(), now()),
                    (gen_random_uuid(), 'seats', 'Seats', 9, now(), now()),
                    (gen_random_uuid(), 'interior', 'Interior', 10, now(), now()),
                    (gen_random_uuid(), 'exterior', 'Exterior', 11, now(), now()),
                    (gen_random_uuid(), 'lighting', 'Lighting', 12, now(), now()),
                    (gen_random_uuid(), 'wheels', 'Wheels & tires', 13, now(), now()),
                    (gen_random_uuid(), 'charging', 'Charging & battery', 14, now(), now()),
                    (gen_random_uuid(), 'performance', 'Performance', 15, now(), now()),
                    (gen_random_uuid(), 'general', 'General', 16, now(), now())
                ON CONFLICT (code) DO NOTHING;
                """);

            // Backfill feature definitions from the features/options/packages arrays (B-03).
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.feature_definitions (id, code, name, created_at, updated_at)
                WITH entries AS (
                    SELECT
                        v.vehicle_id,
                        btrim(entry) AS txt,
                        btrim(regexp_replace(lower(btrim(entry)), '[^a-z0-9]+', '-', 'g'), '-') AS code
                    FROM catalog.vehicles AS v
                    CROSS JOIN (
                        VALUES ('features'), ('options'), ('packages')
                    ) AS sections(section)
                    CROSS JOIN LATERAL jsonb_array_elements_text(
                        CASE WHEN jsonb_typeof(v.specs -> sections.section) = 'array'
                             THEN v.specs -> sections.section ELSE '[]'::jsonb END) AS entry
                    WHERE btrim(entry) <> ''
                ),
                first_seen AS (
                    SELECT DISTINCT ON (code) code, txt
                    FROM entries
                    WHERE code <> ''
                    ORDER BY code, vehicle_id
                )
                SELECT gen_random_uuid(), code, left(txt, 240), now(), now()
                FROM first_seen
                ON CONFLICT (code) DO NOTHING;
                """);

            // Backfill trim-year assignments with per-row provenance (B-03).
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.trim_year_features
                    (id, trim_year_id, feature_definition_id, kind,
                     source_name, source_url, verification_status, verified_at,
                     created_at, updated_at)
                WITH entries AS (
                    SELECT
                        v.vehicle_id,
                        k.kind,
                        btrim(entry) AS txt,
                        btrim(regexp_replace(lower(btrim(entry)), '[^a-z0-9]+', '-', 'g'), '-') AS code
                    FROM catalog.vehicles AS v
                    CROSS JOIN (
                        VALUES ('Standard', 'features'), ('Option', 'options'), ('Package', 'packages')
                    ) AS k(kind, section)
                    CROSS JOIN LATERAL jsonb_array_elements_text(
                        CASE WHEN jsonb_typeof(v.specs -> k.section) = 'array'
                             THEN v.specs -> k.section ELSE '[]'::jsonb END) AS entry
                    WHERE btrim(entry) <> ''
                ),
                sources AS (
                    SELECT
                        vehicle_id,
                        NULLIF(btrim(provenance #>> '{source_name}'), '') AS source_name,
                        NULLIF(btrim(provenance #>> '{source_url}'), '') AS source_url,
                        NULLIF(btrim(provenance #>> '{verified_at}'), '')::timestamptz AS verified_at_raw,
                        COALESCE(NULLIF(btrim(provenance #>> '{verification_status}'), ''), 'Unverified') AS status_raw
                    FROM catalog.vehicles
                )
                SELECT DISTINCT ON (v.trim_year_id, d.id, e.kind)
                    gen_random_uuid(),
                    v.trim_year_id,
                    d.id,
                    e.kind,
                    src.source_name,
                    src.source_url,
                    CASE
                        WHEN src.status_raw IN ('Verified', 'Rejected')
                             AND src.verified_at_raw IS NOT NULL
                             AND src.source_name IS NOT NULL
                        THEN src.status_raw
                        ELSE 'Unverified'
                    END,
                    CASE
                        WHEN src.status_raw IN ('Verified', 'Rejected')
                             AND src.verified_at_raw IS NOT NULL
                             AND src.source_name IS NOT NULL
                        THEN src.verified_at_raw
                    END,
                    now(),
                    now()
                FROM entries AS e
                JOIN catalog.vehicles AS v ON v.vehicle_id = e.vehicle_id
                JOIN catalog.feature_definitions AS d ON d.code = e.code
                JOIN sources AS src ON src.vehicle_id = e.vehicle_id
                WHERE e.code <> ''
                  AND v.trim_year_id IS NOT NULL
                ORDER BY v.trim_year_id, d.id, e.kind, e.vehicle_id
                ON CONFLICT (trim_year_id, feature_definition_id, kind) DO NOTHING;
                """);

            // Tag definitions with every matching category keyword (mirrors FeatureCategoryRules in C#).
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.feature_definition_categories
                    (id, feature_definition_id, category_id, created_at)
                SELECT gen_random_uuid(), f.id, c.id, now()
                FROM catalog.feature_definitions AS f
                JOIN (
                    VALUES
                        ('powertrain', 'engine'), ('powertrain', 'motor'), ('powertrain', 'electric'),
                        ('powertrain', 'hybrid'), ('powertrain', 'turbo'), ('powertrain', 'steptronic'),
                        ('powertrain', 'transmission'), ('powertrain', 'gearbox'), ('powertrain', 'xdrive'),
                        ('powertrain', 'quattro'), ('powertrain', '4matic'), ('powertrain', 'plug-in'),
                        ('powertrain', 'cylinder'), ('powertrain', 'diesel'),
                        ('chassis', 'suspension'), ('chassis', 'differential'), ('chassis', 'servotronic'),
                        ('chassis', 'steering'), ('chassis', 'damping'), ('chassis', 'chassis'),
                        ('chassis', 'anti-roll'), ('chassis', 'ride control'), ('chassis', 'active roll'),
                        ('brakes', 'brake'),
                        ('dynamics', 'dynamic mode'), ('dynamics', 'launch control'), ('dynamics', 'track mode'),
                        ('dynamics', 'traction control'), ('dynamics', 'stability'), ('dynamics', 'dsc'),
                        ('dynamics', 'drive mode'), ('dynamics', 'sport mode'),
                        ('safety', 'collision'), ('safety', 'emergency braking'), ('safety', 'airbag'),
                        ('safety', 'traction control'), ('safety', 'stability'), ('safety', 'dsc'),
                        ('safety', 'pre-collision'),
                        ('assistance', 'cruise control'), ('assistance', 'lane'), ('assistance', 'blind spot'),
                        ('assistance', 'blind-spot'), ('assistance', 'parking'), ('assistance', 'camera'),
                        ('assistance', 'head-up'), ('assistance', 'head up'), ('assistance', 'driver assistance'),
                        ('assistance', 'driving assistant'), ('assistance', 'sensor'), ('assistance', 'automatic emergency'),
                        ('infotainment', 'display'), ('infotainment', 'idrive'), ('infotainment', 'carplay'),
                        ('infotainment', 'android auto'), ('infotainment', 'audio'), ('infotainment', 'screen'),
                        ('infotainment', 'navigation'), ('infotainment', 'hud'), ('infotainment', 'instrument'),
                        ('infotainment', 'voice'), ('infotainment', 'speaker'),
                        ('connectivity', 'wireless'), ('connectivity', 'bluetooth'), ('connectivity', 'wi-fi'),
                        ('connectivity', 'wifi'), ('connectivity', 'connected'), ('connectivity', 'ota'),
                        ('connectivity', 'smartphone'),
                        ('comfort', 'climate'), ('comfort', 'heated'), ('comfort', 'ventilated'),
                        ('comfort', 'massage'), ('comfort', 'acoustic'), ('comfort', 'sunshade'),
                        ('comfort', 'air conditioning'), ('comfort', 'fragrance'),
                        ('seats', 'seat'),
                        ('interior', 'trim'), ('interior', 'leather'), ('interior', 'steering wheel'),
                        ('interior', 'dashboard'), ('interior', 'alcantara'),
                        ('exterior', 'aerodynamic'), ('exterior', 'aero'), ('exterior', 'spoiler'),
                        ('exterior', 'roof'), ('exterior', 'diffuser'), ('exterior', 'grille'), ('exterior', 'mirror'),
                        ('lighting', 'lighting'), ('lighting', 'laserlight'), ('lighting', 'headlight'),
                        ('lighting', 'led'), ('lighting', 'ambient light'),
                        ('wheels', 'wheels'), ('wheels', 'alloy wheel'), ('wheels', 'rim'),
                        ('wheels', 'tire'), ('wheels', 'tyre'),
                        ('charging', 'charging'), ('charging', 'charger'), ('charging', 'wallbox'),
                        ('charging', 'vehicle-to-load'), ('charging', 'vehicle-to-home'),
                        ('performance', 'performance'), ('performance', 'sport'), ('performance', 'track'),
                        ('performance', 'launch')
                ) AS kw(category_code, keyword) ON TRUE
                JOIN catalog.feature_categories AS c ON c.code = kw.category_code
                WHERE lower(f.name) LIKE '%' || kw.keyword || '%'
                ON CONFLICT (feature_definition_id, category_id) DO NOTHING;
                """);

            // Anything unmatched falls back to the general category.
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.feature_definition_categories
                    (id, feature_definition_id, category_id, created_at)
                SELECT gen_random_uuid(), f.id, c.id, now()
                FROM catalog.feature_definitions AS f
                JOIN catalog.feature_categories AS c ON c.code = 'general'
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM catalog.feature_definition_categories AS link
                    WHERE link.feature_definition_id = f.id)
                ON CONFLICT (feature_definition_id, category_id) DO NOTHING;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "feature_definition_categories",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "trim_year_features",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "feature_categories",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "feature_definitions",
                schema: "catalog");
        }
    }
}
