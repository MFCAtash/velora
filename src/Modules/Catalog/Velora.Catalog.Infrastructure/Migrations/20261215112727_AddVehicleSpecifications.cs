using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velora.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddVehicleSpecifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "specification_definitions",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    group = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    value_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    unit_code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_specification_definitions", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_specifications",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    trim_year_id = table.Column<Guid>(type: "uuid", nullable: false),
                    definition_id = table.Column<Guid>(type: "uuid", nullable: false),
                    value_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    market_code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "GLOBAL"),
                    numeric_value = table.Column<decimal>(type: "numeric(18,4)", nullable: true),
                    text_value = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    boolean_value = table.Column<bool>(type: "boolean", nullable: true),
                    unit_code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    source_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    source_url = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    verification_status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    verified_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_specifications", x => x.id);
                    table.CheckConstraint("ck_vehicle_specifications_value_type", "(\"value_type\" = 'Numeric' AND \"numeric_value\" IS NOT NULL AND \"text_value\" IS NULL AND \"boolean_value\" IS NULL) OR (\"value_type\" = 'Text' AND \"numeric_value\" IS NULL AND \"text_value\" IS NOT NULL AND \"boolean_value\" IS NULL) OR (\"value_type\" = 'Boolean' AND \"numeric_value\" IS NULL AND \"text_value\" IS NULL AND \"boolean_value\" IS NOT NULL)");
                    table.CheckConstraint("ck_vehicle_specifications_verification", "(\"verification_status\" IN ('Unverified', 'Verified', 'Rejected')) AND ((\"verification_status\" = 'Unverified' AND \"verified_at\" IS NULL) OR (\"verification_status\" IN ('Verified', 'Rejected') AND \"verified_at\" IS NOT NULL AND \"source_name\" IS NOT NULL AND btrim(\"source_name\") <> ''))");
                    table.ForeignKey(
                        name: "FK_vehicle_specifications_specification_definitions_definition~",
                        column: x => x.definition_id,
                        principalSchema: "catalog",
                        principalTable: "specification_definitions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vehicle_specifications_vehicle_trim_years_trim_year_id",
                        column: x => x.trim_year_id,
                        principalSchema: "catalog",
                        principalTable: "vehicle_trim_years",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_specification_definitions_group",
                schema: "catalog",
                table: "specification_definitions",
                column: "group");

            migrationBuilder.CreateIndex(
                name: "ux_specification_definitions_code",
                schema: "catalog",
                table: "specification_definitions",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_specifications_definition_id",
                schema: "catalog",
                table: "vehicle_specifications",
                column: "definition_id");

            migrationBuilder.CreateIndex(
                name: "ix_vehicle_specifications_verification_status",
                schema: "catalog",
                table: "vehicle_specifications",
                column: "verification_status");

            migrationBuilder.CreateIndex(
                name: "ux_vehicle_specifications_trim_definition_market",
                schema: "catalog",
                table: "vehicle_specifications",
                columns: new[] { "trim_year_id", "definition_id", "market_code" },
                unique: true);

            // Backfill definitions from every flattened leaf of the existing specs JSON (B-02).
            // Null leaves create definitions only; arrays are skipped (features are B-03).
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.specification_definitions
                    (id, code, "group", value_type, unit_code, sort_order, created_at, updated_at)
                WITH RECURSIVE flat(vehicle_id, code, val) AS (
                    SELECT v.vehicle_id, section.key, section.value
                    FROM catalog.vehicles AS v
                    CROSS JOIN LATERAL jsonb_each(v.specs) AS section
                    WHERE jsonb_typeof(section.value) = 'object'
                      AND section.key NOT IN (
                          'vehicle_id', 'brand', 'model', 'generation', 'trim', 'model_year',
                          'body_type', 'fuel_type', 'transmission', 'drivetrain',
                          'media', 'availability', 'provenance')
                    UNION ALL
                    SELECT parent.vehicle_id, parent.code || '.' || child.key, child.value
                    FROM flat AS parent
                    CROSS JOIN LATERAL jsonb_each(
                        CASE WHEN jsonb_typeof(parent.val) = 'object'
                             THEN parent.val ELSE '{}'::jsonb END) AS child
                ),
                leaves AS (
                    SELECT lower(code) AS code, jsonb_typeof(val) AS kind
                    FROM flat
                    WHERE jsonb_typeof(val) <> 'object'
                      AND jsonb_typeof(val) <> 'array'
                ),
                agg AS (
                    SELECT
                        code,
                        bool_or(kind = 'number') AS has_number,
                        bool_or(kind = 'string') AS has_string,
                        bool_or(kind = 'boolean') AS has_bool
                    FROM leaves
                    GROUP BY code
                ),
                with_unit AS (
                    SELECT
                        code,
                        split_part(code, '.', 1) AS grp,
                        CASE
                            WHEN code ~ '_l_100km$' THEN 'l/100km'
                            WHEN code ~ '_kwh_100km$' THEN 'kwh/100km'
                            WHEN code ~ '_g_km$' THEN 'g/km'
                            WHEN code ~ '_kwh$' THEN 'kwh'
                            WHEN code ~ '_cc$' THEN 'cc'
                            WHEN code ~ '_hp$' THEN 'hp'
                            WHEN code ~ '_kw$' THEN 'kw'
                            WHEN code ~ '_nm$' THEN 'nm'
                            WHEN code ~ '_kph$' THEN 'kph'
                            WHEN code ~ '_mm$' THEN 'mm'
                            WHEN code ~ '_kg$' THEN 'kg'
                            WHEN code ~ '_min$' THEN 'min'
                            WHEN code ~ '_km$' THEN 'km'
                            WHEN code ~ '_l$' THEN 'l'
                            WHEN code ~ '_s$' THEN 's'
                            ELSE NULL
                        END AS unit_code,
                        has_number,
                        has_string,
                        has_bool
                    FROM agg
                )
                SELECT
                    gen_random_uuid(),
                    code,
                    grp,
                    CASE
                        WHEN has_number AND NOT has_string AND NOT has_bool THEN 'Numeric'
                        WHEN has_bool AND NOT has_number AND NOT has_string THEN 'Boolean'
                        WHEN NOT has_number AND NOT has_string AND NOT has_bool AND unit_code IS NOT NULL THEN 'Numeric'
                        ELSE 'Text'
                    END,
                    unit_code,
                    CASE grp
                        WHEN 'engine' THEN 0
                        WHEN 'performance' THEN 1
                        WHEN 'dimensions' THEN 2
                        WHEN 'capacity' THEN 3
                        WHEN 'efficiency' THEN 4
                        ELSE 100
                    END,
                    now(),
                    now()
                FROM with_unit
                ON CONFLICT (code) DO NOTHING;
                """);

            // Backfill typed values for linked vehicles; provenance is copied per value and only
            // retained as Verified/Rejected when the source data actually carries it (B-02).
            migrationBuilder.Sql(
                """
                INSERT INTO catalog.vehicle_specifications
                    (id, trim_year_id, definition_id, value_type, market_code,
                     numeric_value, text_value, boolean_value, unit_code,
                     source_name, source_url, verification_status, verified_at,
                     created_at, updated_at)
                WITH RECURSIVE flat(vehicle_id, code, val) AS (
                    SELECT v.vehicle_id, section.key, section.value
                    FROM catalog.vehicles AS v
                    CROSS JOIN LATERAL jsonb_each(v.specs) AS section
                    WHERE jsonb_typeof(section.value) = 'object'
                      AND section.key NOT IN (
                          'vehicle_id', 'brand', 'model', 'generation', 'trim', 'model_year',
                          'body_type', 'fuel_type', 'transmission', 'drivetrain',
                          'media', 'availability', 'provenance')
                    UNION ALL
                    SELECT parent.vehicle_id, parent.code || '.' || child.key, child.value
                    FROM flat AS parent
                    CROSS JOIN LATERAL jsonb_each(
                        CASE WHEN jsonb_typeof(parent.val) = 'object'
                             THEN parent.val ELSE '{}'::jsonb END) AS child
                ),
                leaves AS (
                    SELECT
                        vehicle_id,
                        lower(code) AS code,
                        val #>> '{}' AS txt
                    FROM flat
                    WHERE jsonb_typeof(val) NOT IN ('object', 'array', 'null')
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
                SELECT
                    gen_random_uuid(),
                    v.trim_year_id,
                    d.id,
                    d.value_type,
                    'GLOBAL',
                    CASE WHEN d.value_type = 'Numeric' THEN leaf.txt::numeric END,
                    CASE WHEN d.value_type = 'Text' THEN leaf.txt END,
                    CASE WHEN d.value_type = 'Boolean' THEN leaf.txt::boolean END,
                    d.unit_code,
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
                FROM leaves AS leaf
                JOIN catalog.vehicles AS v ON v.vehicle_id = leaf.vehicle_id
                JOIN catalog.specification_definitions AS d ON d.code = leaf.code
                JOIN sources AS src ON src.vehicle_id = leaf.vehicle_id
                WHERE v.trim_year_id IS NOT NULL
                  AND NOT (d.value_type = 'Text' AND length(leaf.txt) > 1024)
                ON CONFLICT (trim_year_id, definition_id, market_code) DO NOTHING;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vehicle_specifications",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "specification_definitions",
                schema: "catalog");
        }
    }
}
