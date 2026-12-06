DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'catalog') THEN
        CREATE SCHEMA catalog;
    END IF;
END $EF$;
CREATE TABLE IF NOT EXISTS catalog.__ef_migrations_history (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___ef_migrations_history" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
        IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'catalog') THEN
            CREATE SCHEMA catalog;
        END IF;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
        IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'infra') THEN
            CREATE SCHEMA infra;
        END IF;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE TABLE catalog.brands (
        id uuid NOT NULL,
        name character varying(120) NOT NULL,
        slug character varying(140) NOT NULL,
        logo_url character varying(2048),
        status character varying(20) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        deleted_at timestamptz,
        CONSTRAINT "PK_brands" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE TABLE infra.outbox_messages (
        id uuid NOT NULL,
        module character varying(64) NOT NULL,
        type character varying(256) NOT NULL,
        payload jsonb NOT NULL,
        occurred_at timestamptz NOT NULL,
        processed_at timestamptz,
        attempts integer NOT NULL DEFAULT 0,
        next_attempt_at timestamptz,
        last_error character varying(4000),
        correlation_id uuid,
        causation_id uuid,
        CONSTRAINT "PK_outbox_messages" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE TABLE catalog.brand_translations (
        id uuid NOT NULL,
        language_code character varying(10) NOT NULL,
        name character varying(120) NOT NULL,
        description character varying(2000),
        brand_id uuid NOT NULL,
        CONSTRAINT "PK_brand_translations" PRIMARY KEY (id),
        CONSTRAINT "FK_brand_translations_brands_brand_id" FOREIGN KEY (brand_id) REFERENCES catalog.brands (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE UNIQUE INDEX ux_brand_translations_brand_language ON catalog.brand_translations (brand_id, language_code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE INDEX ix_brands_name ON catalog.brands (name);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE UNIQUE INDEX ux_brands_slug_active ON catalog.brands (slug) WHERE deleted_at IS NULL;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE INDEX ix_outbox_occurred_at ON infra.outbox_messages (occurred_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    CREATE INDEX ix_outbox_pending ON infra.outbox_messages (processed_at, next_attempt_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205070510_InitialCreate') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261205070510_InitialCreate', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    DROP INDEX infra.ix_outbox_occurred_at;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    DROP INDEX infra.ix_outbox_pending;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    ALTER TABLE infra.outbox_messages ADD dead_lettered_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    ALTER TABLE infra.outbox_messages ADD locked_by character varying(64);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    ALTER TABLE infra.outbox_messages ADD locked_until timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    CREATE TABLE infra.inbox_messages (
        id bigint GENERATED ALWAYS AS IDENTITY,
        message_id uuid NOT NULL,
        consumer character varying(128) NOT NULL,
        type character varying(256) NOT NULL,
        received_at timestamptz NOT NULL,
        processed_at timestamptz,
        status character varying(16) NOT NULL,
        last_error character varying(4000),
        CONSTRAINT "PK_inbox_messages" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    CREATE INDEX ix_outbox_dead_lettered ON infra.outbox_messages (dead_lettered_at) WHERE dead_lettered_at IS NOT NULL;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    CREATE INDEX ix_outbox_pending ON infra.outbox_messages (occurred_at) WHERE processed_at IS NULL AND dead_lettered_at IS NULL;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    CREATE INDEX ix_inbox_received_at ON infra.inbox_messages (received_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    CREATE UNIQUE INDEX ux_inbox_consumer_message ON infra.inbox_messages (consumer, message_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261205125349_DurableOutboxInbox') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261205125349_DurableOutboxInbox', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    CREATE TABLE catalog.vehicles (
        vehicle_id character varying(120) NOT NULL,
        brand_slug character varying(140) NOT NULL,
        brand_name character varying(160) NOT NULL,
        model_slug character varying(160) NOT NULL,
        model_name character varying(160) NOT NULL,
        generation character varying(160),
        generation_year_from integer,
        trim_slug character varying(160),
        trim_name character varying(160),
        model_year integer NOT NULL,
        body_type character varying(120) NOT NULL,
        fuel_type character varying(120) NOT NULL,
        transmission character varying(160) NOT NULL,
        drivetrain character varying(120) NOT NULL,
        engine_description character varying(400),
        engine_displacement_cc integer,
        power_hp integer,
        torque_nm integer,
        acceleration_0_100_s numeric(8,3),
        top_speed_kph integer,
        availability_status character varying(64) NOT NULL,
        location character varying(160),
        specs jsonb NOT NULL,
        provenance jsonb NOT NULL,
        verification_status character varying(64) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicles" PRIMARY KEY (vehicle_id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    CREATE TABLE catalog.vehicle_media (
        id bigint GENERATED ALWAYS AS IDENTITY,
        vehicle_id character varying(120) NOT NULL,
        type character varying(32) NOT NULL,
        angle character varying(64),
        file character varying(1024) NOT NULL,
        alt character varying(512) NOT NULL,
        credit character varying(256),
        license character varying(256),
        source_url character varying(1024),
        verified boolean NOT NULL,
        verified_by character varying(256),
        CONSTRAINT "PK_vehicle_media" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_media_vehicles_vehicle_id" FOREIGN KEY (vehicle_id) REFERENCES catalog.vehicles (vehicle_id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    CREATE INDEX ix_vehicle_media_vehicle_id ON catalog.vehicle_media (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    CREATE INDEX ix_vehicles_body_type ON catalog.vehicles (body_type);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    CREATE INDEX ix_vehicles_brand_slug ON catalog.vehicles (brand_slug);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    CREATE INDEX ix_vehicles_fuel_type ON catalog.vehicles (fuel_type);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    CREATE INDEX ix_vehicles_model_slug ON catalog.vehicles (model_slug);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261206075331_AddCatalogVehicles') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261206075331_AddCatalogVehicles', '10.0.15');
    END IF;
END $EF$;
COMMIT;

