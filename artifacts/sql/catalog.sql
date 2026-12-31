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

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208081705_Phase4EngagementEvents') THEN
    CREATE TABLE catalog.engagement_events (
        id uuid NOT NULL,
        event_type character varying(50) NOT NULL,
        vehicle_id character varying(120),
        result_count integer,
        occurred_at timestamptz NOT NULL,
        CONSTRAINT "PK_engagement_events" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208081705_Phase4EngagementEvents') THEN
    CREATE INDEX ix_engagement_events_event_type ON catalog.engagement_events (event_type);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208081705_Phase4EngagementEvents') THEN
    CREATE INDEX ix_engagement_events_occurred_at ON catalog.engagement_events (occurred_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208081705_Phase4EngagementEvents') THEN
    CREATE INDEX ix_engagement_events_vehicle_id ON catalog.engagement_events (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208081705_Phase4EngagementEvents') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261208081705_Phase4EngagementEvents', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    CREATE TABLE catalog.user_collection_vehicles (
        collection_id uuid NOT NULL,
        vehicle_id character varying(120) NOT NULL,
        note character varying(2000),
        added_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_user_collection_vehicles" PRIMARY KEY (collection_id, vehicle_id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    CREATE TABLE catalog.user_collections (
        id uuid NOT NULL,
        user_id uuid NOT NULL,
        name character varying(80) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_user_collections" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    CREATE TABLE catalog.user_saved_searches (
        id uuid NOT NULL,
        user_id uuid NOT NULL,
        name character varying(80) NOT NULL,
        params jsonb NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_user_saved_searches" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    CREATE INDEX ix_user_collection_vehicles_vehicle_id ON catalog.user_collection_vehicles (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    CREATE INDEX ix_user_collections_user_id ON catalog.user_collections (user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    CREATE UNIQUE INDEX ux_user_collections_user_name ON catalog.user_collections (user_id, name);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    CREATE INDEX ix_user_saved_searches_user_id ON catalog.user_saved_searches (user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208140239_Phase4UserDiscovery') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261208140239_Phase4UserDiscovery', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208145332_Phase4Alerts') THEN
    CREATE TABLE catalog.user_alert_rules (
        id uuid NOT NULL,
        user_id uuid NOT NULL,
        name character varying(80) NOT NULL,
        params jsonb NOT NULL,
        is_active boolean NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_user_alert_rules" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208145332_Phase4Alerts') THEN
    CREATE TABLE catalog.user_notifications (
        id uuid NOT NULL,
        user_id uuid NOT NULL,
        rule_id uuid NOT NULL,
        vehicle_id character varying(120) NOT NULL,
        title character varying(240) NOT NULL,
        body character varying(500) NOT NULL,
        event_type character varying(50) NOT NULL,
        created_at timestamptz NOT NULL,
        is_read boolean NOT NULL,
        read_at timestamptz,
        CONSTRAINT "PK_user_notifications" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208145332_Phase4Alerts') THEN
    CREATE INDEX ix_user_alert_rules_user_id ON catalog.user_alert_rules (user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208145332_Phase4Alerts') THEN
    CREATE INDEX ix_user_notifications_unread ON catalog.user_notifications (user_id, is_read);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208145332_Phase4Alerts') THEN
    CREATE INDEX ix_user_notifications_user_id ON catalog.user_notifications (user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208145332_Phase4Alerts') THEN
    CREATE UNIQUE INDEX ux_user_notifications_no_double ON catalog.user_notifications (rule_id, vehicle_id, event_type);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261208145332_Phase4Alerts') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261208145332_Phase4Alerts', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214194423_AddSharedAuditEvents') THEN
    CREATE TABLE infra.audit_events (
        id bigint GENERATED ALWAYS AS IDENTITY,
        occurred_at timestamptz NOT NULL,
        category character varying(32) NOT NULL,
        module character varying(64) NOT NULL,
        actor_user_id uuid,
        actor_label character varying(256),
        action character varying(128) NOT NULL,
        resource character varying(128) NOT NULL,
        resource_id character varying(256),
        outcome character varying(64) NOT NULL,
        correlation_id character varying(128),
        ip_address character varying(64),
        changes jsonb,
        previous_hash character varying(64) NOT NULL,
        event_hash character varying(64) NOT NULL,
        CONSTRAINT "PK_audit_events" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214194423_AddSharedAuditEvents') THEN
    CREATE INDEX ix_audit_events_actor_user_id ON infra.audit_events (actor_user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214194423_AddSharedAuditEvents') THEN
    CREATE INDEX ix_audit_events_category_occurred_at ON infra.audit_events (category, occurred_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214194423_AddSharedAuditEvents') THEN
    CREATE INDEX ix_audit_events_occurred_at ON infra.audit_events (occurred_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214194423_AddSharedAuditEvents') THEN
    CREATE UNIQUE INDEX ux_audit_events_event_hash ON infra.audit_events (event_hash);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214194423_AddSharedAuditEvents') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261214194423_AddSharedAuditEvents', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214214645_AddSharedIdempotencyKeys') THEN
    CREATE TABLE infra.idempotency_keys (
        key character varying(400) NOT NULL,
        request_hash character varying(64) NOT NULL,
        state character varying(16) NOT NULL,
        response_status integer,
        response_body text,
        response_content_type character varying(256),
        created_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        completed_at timestamptz,
        CONSTRAINT "PK_idempotency_keys" PRIMARY KEY (key)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214214645_AddSharedIdempotencyKeys') THEN
    CREATE INDEX ix_idempotency_keys_expires_at ON infra.idempotency_keys (expires_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261214214645_AddSharedIdempotencyKeys') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261214214645_AddSharedIdempotencyKeys', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    ALTER TABLE catalog.vehicles ADD trim_year_id uuid;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE TABLE catalog.vehicle_models (
        id uuid NOT NULL,
        brand_id uuid NOT NULL,
        name character varying(160) NOT NULL,
        slug character varying(160) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicle_models" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_models_brands_brand_id" FOREIGN KEY (brand_id) REFERENCES catalog.brands (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE TABLE catalog.vehicle_generations (
        id uuid NOT NULL,
        model_id uuid NOT NULL,
        name character varying(160) NOT NULL,
        slug character varying(160) NOT NULL,
        year_from integer,
        year_to integer,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicle_generations" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_generations_vehicle_models_model_id" FOREIGN KEY (model_id) REFERENCES catalog.vehicle_models (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE TABLE catalog.vehicle_trims (
        id uuid NOT NULL,
        generation_id uuid NOT NULL,
        name character varying(160) NOT NULL,
        slug character varying(160) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicle_trims" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_trims_vehicle_generations_generation_id" FOREIGN KEY (generation_id) REFERENCES catalog.vehicle_generations (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE TABLE catalog.vehicle_trim_years (
        id uuid NOT NULL,
        trim_id uuid NOT NULL,
        year integer NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicle_trim_years" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_trim_years_vehicle_trims_trim_id" FOREIGN KEY (trim_id) REFERENCES catalog.vehicle_trims (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE INDEX ix_vehicles_trim_year_id ON catalog.vehicles (trim_year_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE UNIQUE INDEX ux_vehicle_generations_model_slug ON catalog.vehicle_generations (model_id, slug);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE UNIQUE INDEX ux_vehicle_models_brand_slug ON catalog.vehicle_models (brand_id, slug);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE UNIQUE INDEX ux_vehicle_trim_years_trim_year ON catalog.vehicle_trim_years (trim_id, year);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    CREATE UNIQUE INDEX ux_vehicle_trims_generation_slug ON catalog.vehicle_trims (generation_id, slug);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    ALTER TABLE catalog.vehicles ADD CONSTRAINT "FK_vehicles_vehicle_trim_years_trim_year_id" FOREIGN KEY (trim_year_id) REFERENCES catalog.vehicle_trim_years (id) ON DELETE RESTRICT;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    INSERT INTO catalog.vehicle_models (id, brand_id, name, slug, created_at, updated_at)
    SELECT gen_random_uuid(), b.id, src.model_name, src.model_slug, now(), now()
    FROM (
        SELECT DISTINCT ON (brand_slug, model_slug) brand_slug, model_slug, model_name
        FROM catalog.vehicles
        ORDER BY brand_slug, model_slug, vehicle_id
    ) AS src
    JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
    ON CONFLICT (brand_id, slug) DO NOTHING;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    INSERT INTO catalog.vehicle_generations
        (id, model_id, name, slug, year_from, year_to, created_at, updated_at)
    SELECT gen_random_uuid(),
           m.id,
           btrim(src.generation),
           btrim(regexp_replace(lower(btrim(src.generation)), '[^a-z0-9]+', '-', 'g'), '-'),
           src.generation_year_from,
           NULL,
           now(),
           now()
    FROM (
        SELECT DISTINCT ON (brand_slug, model_slug, generation)
            brand_slug, model_slug, generation, generation_year_from
        FROM catalog.vehicles
        WHERE generation IS NOT NULL AND btrim(generation) <> ''
        ORDER BY brand_slug, model_slug, generation, vehicle_id
    ) AS src
    JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
    JOIN catalog.vehicle_models AS m ON m.brand_id = b.id AND m.slug = src.model_slug
    ON CONFLICT (model_id, slug) DO NOTHING;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    INSERT INTO catalog.vehicle_trims (id, generation_id, name, slug, created_at, updated_at)
    SELECT gen_random_uuid(),
           g.id,
           COALESCE(NULLIF(btrim(src.trim_name), ''), src.trim_slug),
           src.trim_slug,
           now(),
           now()
    FROM (
        SELECT DISTINCT ON (brand_slug, model_slug, generation, trim_slug)
            brand_slug, model_slug, generation, trim_slug, trim_name
        FROM catalog.vehicles
        WHERE generation IS NOT NULL AND btrim(generation) <> ''
          AND trim_slug IS NOT NULL AND btrim(trim_slug) <> ''
        ORDER BY brand_slug, model_slug, generation, trim_slug, vehicle_id
    ) AS src
    JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
    JOIN catalog.vehicle_models AS m ON m.brand_id = b.id AND m.slug = src.model_slug
    JOIN catalog.vehicle_generations AS g
        ON g.model_id = m.id
       AND g.slug = btrim(regexp_replace(lower(btrim(src.generation)), '[^a-z0-9]+', '-', 'g'), '-')
    ON CONFLICT (generation_id, slug) DO NOTHING;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    INSERT INTO catalog.vehicle_trim_years (id, trim_id, year, created_at)
    SELECT gen_random_uuid(), t.id, src.model_year, now()
    FROM (
        SELECT DISTINCT ON (brand_slug, model_slug, generation, trim_slug, model_year)
            brand_slug, model_slug, generation, trim_slug, model_year
        FROM catalog.vehicles
        WHERE generation IS NOT NULL AND btrim(generation) <> ''
          AND trim_slug IS NOT NULL AND btrim(trim_slug) <> ''
        ORDER BY brand_slug, model_slug, generation, trim_slug, model_year, vehicle_id
    ) AS src
    JOIN catalog.brands AS b ON b.slug = src.brand_slug AND b.deleted_at IS NULL
    JOIN catalog.vehicle_models AS m ON m.brand_id = b.id AND m.slug = src.model_slug
    JOIN catalog.vehicle_generations AS g
        ON g.model_id = m.id
       AND g.slug = btrim(regexp_replace(lower(btrim(src.generation)), '[^a-z0-9]+', '-', 'g'), '-')
    JOIN catalog.vehicle_trims AS t
        ON t.generation_id = g.id
       AND t.slug = src.trim_slug
    ON CONFLICT (trim_id, year) DO NOTHING;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    UPDATE catalog.vehicles AS v
    SET trim_year_id = ty.id
    FROM catalog.brands AS b,
         catalog.vehicle_models AS m,
         catalog.vehicle_generations AS g,
         catalog.vehicle_trims AS t,
         catalog.vehicle_trim_years AS ty
    WHERE b.deleted_at IS NULL
      AND b.slug = v.brand_slug
      AND m.brand_id = b.id
      AND m.slug = v.model_slug
      AND g.model_id = m.id
      AND g.slug = btrim(regexp_replace(lower(btrim(v.generation)), '[^a-z0-9]+', '-', 'g'), '-')
      AND t.generation_id = g.id
      AND t.slug = v.trim_slug
      AND ty.trim_id = t.id
      AND ty.year = v.model_year
      AND v.trim_year_id IS DISTINCT FROM ty.id;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215092033_AddVehicleTaxonomy') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261215092033_AddVehicleTaxonomy', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    CREATE TABLE catalog.specification_definitions (
        id uuid NOT NULL,
        code character varying(200) NOT NULL,
        "group" character varying(80) NOT NULL,
        value_type character varying(20) NOT NULL,
        unit_code character varying(32),
        sort_order integer NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_specification_definitions" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    CREATE TABLE catalog.vehicle_specifications (
        id uuid NOT NULL,
        trim_year_id uuid NOT NULL,
        definition_id uuid NOT NULL,
        value_type character varying(20) NOT NULL,
        market_code character varying(20) NOT NULL DEFAULT 'GLOBAL',
        numeric_value numeric(18,4),
        text_value character varying(1024),
        boolean_value boolean,
        unit_code character varying(32),
        source_name character varying(256),
        source_url character varying(1024),
        verification_status character varying(20) NOT NULL,
        verified_at timestamptz,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicle_specifications" PRIMARY KEY (id),
        CONSTRAINT ck_vehicle_specifications_value_type CHECK (("value_type" = 'Numeric' AND "numeric_value" IS NOT NULL AND "text_value" IS NULL AND "boolean_value" IS NULL) OR ("value_type" = 'Text' AND "numeric_value" IS NULL AND "text_value" IS NOT NULL AND "boolean_value" IS NULL) OR ("value_type" = 'Boolean' AND "numeric_value" IS NULL AND "text_value" IS NULL AND "boolean_value" IS NOT NULL)),
        CONSTRAINT ck_vehicle_specifications_verification CHECK (("verification_status" IN ('Unverified', 'Verified', 'Rejected')) AND (("verification_status" = 'Unverified' AND "verified_at" IS NULL) OR ("verification_status" IN ('Verified', 'Rejected') AND "verified_at" IS NOT NULL AND "source_name" IS NOT NULL AND btrim("source_name") <> ''))),
        CONSTRAINT "FK_vehicle_specifications_specification_definitions_definition~" FOREIGN KEY (definition_id) REFERENCES catalog.specification_definitions (id) ON DELETE RESTRICT,
        CONSTRAINT "FK_vehicle_specifications_vehicle_trim_years_trim_year_id" FOREIGN KEY (trim_year_id) REFERENCES catalog.vehicle_trim_years (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    CREATE INDEX ix_specification_definitions_group ON catalog.specification_definitions ("group");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    CREATE UNIQUE INDEX ux_specification_definitions_code ON catalog.specification_definitions (code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    CREATE INDEX ix_vehicle_specifications_definition_id ON catalog.vehicle_specifications (definition_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    CREATE INDEX ix_vehicle_specifications_verification_status ON catalog.vehicle_specifications (verification_status);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    CREATE UNIQUE INDEX ux_vehicle_specifications_trim_definition_market ON catalog.vehicle_specifications (trim_year_id, definition_id, market_code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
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
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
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
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215112727_AddVehicleSpecifications') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261215112727_AddVehicleSpecifications', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE TABLE catalog.feature_categories (
        id uuid NOT NULL,
        code character varying(160) NOT NULL,
        name character varying(120) NOT NULL,
        sort_order integer NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_feature_categories" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE TABLE catalog.feature_definitions (
        id uuid NOT NULL,
        code character varying(160) NOT NULL,
        name character varying(240) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_feature_definitions" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE TABLE catalog.feature_definition_categories (
        id uuid NOT NULL,
        feature_definition_id uuid NOT NULL,
        category_id uuid NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT "PK_feature_definition_categories" PRIMARY KEY (id),
        CONSTRAINT "FK_feature_definition_categories_feature_categories_category_id" FOREIGN KEY (category_id) REFERENCES catalog.feature_categories (id) ON DELETE RESTRICT,
        CONSTRAINT "FK_feature_definition_categories_feature_definitions_feature_d~" FOREIGN KEY (feature_definition_id) REFERENCES catalog.feature_definitions (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE TABLE catalog.trim_year_features (
        id uuid NOT NULL,
        trim_year_id uuid NOT NULL,
        feature_definition_id uuid NOT NULL,
        kind character varying(20) NOT NULL,
        source_name character varying(256),
        source_url character varying(1024),
        verification_status character varying(20) NOT NULL,
        verified_at timestamptz,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_trim_year_features" PRIMARY KEY (id),
        CONSTRAINT ck_trim_year_features_verification CHECK (("verification_status" IN ('Unverified', 'Verified', 'Rejected')) AND (("verification_status" = 'Unverified' AND "verified_at" IS NULL) OR ("verification_status" IN ('Verified', 'Rejected') AND "verified_at" IS NOT NULL AND "source_name" IS NOT NULL AND btrim("source_name") <> ''))),
        CONSTRAINT "FK_trim_year_features_feature_definitions_feature_definition_id" FOREIGN KEY (feature_definition_id) REFERENCES catalog.feature_definitions (id) ON DELETE RESTRICT,
        CONSTRAINT "FK_trim_year_features_vehicle_trim_years_trim_year_id" FOREIGN KEY (trim_year_id) REFERENCES catalog.vehicle_trim_years (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE UNIQUE INDEX ux_feature_categories_code ON catalog.feature_categories (code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE INDEX ix_feature_definition_categories_category_id ON catalog.feature_definition_categories (category_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE UNIQUE INDEX ux_feature_definition_categories_pair ON catalog.feature_definition_categories (feature_definition_id, category_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE INDEX ix_feature_definitions_name ON catalog.feature_definitions (name);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE UNIQUE INDEX ux_feature_definitions_code ON catalog.feature_definitions (code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE INDEX ix_trim_year_features_feature_definition_id ON catalog.trim_year_features (feature_definition_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    CREATE UNIQUE INDEX ux_trim_year_features_trim_feature_kind ON catalog.trim_year_features (trim_year_id, feature_definition_id, kind);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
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
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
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
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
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
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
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
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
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
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215122301_AddVehicleFeatures') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261215122301_AddVehicleFeatures', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    CREATE TABLE catalog.vehicle_generation_translations (
        id uuid NOT NULL,
        language_code character varying(10) NOT NULL,
        name character varying(160) NOT NULL,
        slug character varying(200) NOT NULL,
        generation_id uuid NOT NULL,
        CONSTRAINT "PK_vehicle_generation_translations" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_generation_translations_vehicle_generations_generat~" FOREIGN KEY (generation_id) REFERENCES catalog.vehicle_generations (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    CREATE TABLE catalog.vehicle_model_translations (
        id uuid NOT NULL,
        language_code character varying(10) NOT NULL,
        name character varying(160) NOT NULL,
        slug character varying(200) NOT NULL,
        model_id uuid NOT NULL,
        CONSTRAINT "PK_vehicle_model_translations" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_model_translations_vehicle_models_model_id" FOREIGN KEY (model_id) REFERENCES catalog.vehicle_models (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    CREATE TABLE catalog.vehicle_trim_translations (
        id uuid NOT NULL,
        language_code character varying(10) NOT NULL,
        name character varying(160) NOT NULL,
        slug character varying(200) NOT NULL,
        trim_id uuid NOT NULL,
        CONSTRAINT "PK_vehicle_trim_translations" PRIMARY KEY (id),
        CONSTRAINT "FK_vehicle_trim_translations_vehicle_trims_trim_id" FOREIGN KEY (trim_id) REFERENCES catalog.vehicle_trims (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    CREATE UNIQUE INDEX ux_vehicle_generation_translations_generation_language ON catalog.vehicle_generation_translations (generation_id, language_code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    CREATE UNIQUE INDEX ux_vehicle_model_translations_model_language ON catalog.vehicle_model_translations (model_id, language_code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    CREATE UNIQUE INDEX ux_vehicle_trim_translations_trim_language ON catalog.vehicle_trim_translations (trim_id, language_code);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    INSERT INTO catalog.vehicle_model_translations (id, model_id, language_code, name, slug)
    SELECT gen_random_uuid(), id, 'en', name, slug
    FROM catalog.vehicle_models
    ON CONFLICT (model_id, language_code) DO NOTHING;

    INSERT INTO catalog.vehicle_generation_translations (id, generation_id, language_code, name, slug)
    SELECT gen_random_uuid(), id, 'en', name, slug
    FROM catalog.vehicle_generations
    ON CONFLICT (generation_id, language_code) DO NOTHING;

    INSERT INTO catalog.vehicle_trim_translations (id, trim_id, language_code, name, slug)
    SELECT gen_random_uuid(), id, 'en', name, slug
    FROM catalog.vehicle_trims
    ON CONFLICT (trim_id, language_code) DO NOTHING;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215125247_AddTaxonomyTranslations') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261215125247_AddTaxonomyTranslations', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215132243_AddVehiclePublication') THEN
    ALTER TABLE catalog.vehicles ADD publication_status character varying(20) NOT NULL DEFAULT 'Draft';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215132243_AddVehiclePublication') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261215132243_AddVehiclePublication', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD checksum_sha256 character varying(64);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD content_type character varying(64);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD height integer;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD license_expires_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD original_file_name character varying(255);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD size_bytes bigint;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD status character varying(20) NOT NULL DEFAULT 'Referenced';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    ALTER TABLE catalog.vehicle_media ADD width integer;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215135844_AddMediaPipelineColumns') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261215135844_AddMediaPipelineColumns', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215142906_AddVehicleImportBatches') THEN
    CREATE TABLE catalog.vehicle_import_batches (
        id uuid NOT NULL,
        file_name character varying(255) NOT NULL,
        status character varying(20) NOT NULL,
        total_rows integer NOT NULL,
        insert_count integer NOT NULL,
        update_count integer NOT NULL,
        unchanged_count integer NOT NULL,
        error_count integer NOT NULL,
        report jsonb NOT NULL,
        payload jsonb NOT NULL,
        prior_state jsonb NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        applied_at timestamptz,
        rolled_back_at timestamptz,
        CONSTRAINT "PK_vehicle_import_batches" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215142906_AddVehicleImportBatches') THEN
    CREATE INDEX ix_vehicle_import_batches_status ON catalog.vehicle_import_batches (status);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261215142906_AddVehicleImportBatches') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261215142906_AddVehicleImportBatches', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261216064843_AddVehicleSearchReadModel') THEN
    CREATE TABLE catalog.vehicle_search_documents (
        vehicle_id character varying(120) NOT NULL,
        search_text text NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicle_search_documents" PRIMARY KEY (vehicle_id),
        CONSTRAINT "FK_vehicle_search_documents_vehicles_vehicle_id" FOREIGN KEY (vehicle_id) REFERENCES catalog.vehicles (vehicle_id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261216064843_AddVehicleSearchReadModel') THEN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261216064843_AddVehicleSearchReadModel') THEN
    CREATE INDEX IF NOT EXISTS ix_vehicle_search_documents_text_trgm
    ON catalog.vehicle_search_documents
    USING GIN (search_text gin_trgm_ops);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261216064843_AddVehicleSearchReadModel') THEN
    CREATE INDEX IF NOT EXISTS ix_vehicle_search_documents_text_fts
    ON catalog.vehicle_search_documents
    USING GIN (to_tsvector('simple', search_text));
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261216064843_AddVehicleSearchReadModel') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261216064843_AddVehicleSearchReadModel', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    ALTER TABLE catalog.vehicles ADD scheduled_publish_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    ALTER TABLE catalog.vehicles ADD version integer NOT NULL DEFAULT 1;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    ALTER TABLE catalog.vehicle_media ADD accent_color character varying(7);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    ALTER TABLE catalog.vehicle_media ADD blurhash character varying(64);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    ALTER TABLE catalog.vehicle_media ADD exif_removed boolean NOT NULL DEFAULT FALSE;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    ALTER TABLE catalog.vehicle_media ADD variants_json jsonb NOT NULL DEFAULT '{}';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    CREATE INDEX ix_vehicles_scheduled_publish_at ON catalog.vehicles (scheduled_publish_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261226083831_F5BMediaMetadataAndScheduledPublication') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261226083831_F5BMediaMetadataAndScheduledPublication', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261230225955_AddSearchNoResultAggregates') THEN
    CREATE TABLE catalog.search_no_result_aggregates (
        query_hash character varying(64) NOT NULL,
        query_text character varying(160) NOT NULL,
        count bigint NOT NULL,
        first_seen_at timestamptz NOT NULL,
        last_seen_at timestamptz NOT NULL,
        CONSTRAINT "PK_search_no_result_aggregates" PRIMARY KEY (query_hash)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261230225955_AddSearchNoResultAggregates') THEN
    CREATE INDEX ix_search_no_result_aggregates_count ON catalog.search_no_result_aggregates (count);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM catalog.__ef_migrations_history WHERE "MigrationId" = '20261230225955_AddSearchNoResultAggregates') THEN
    INSERT INTO catalog.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261230225955_AddSearchNoResultAggregates', '10.0.15');
    END IF;
END $EF$;
COMMIT;
