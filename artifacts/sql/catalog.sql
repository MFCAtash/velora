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

