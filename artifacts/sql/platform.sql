DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'platform') THEN
        CREATE SCHEMA platform;
    END IF;
END $EF$;
CREATE TABLE IF NOT EXISTS platform.__ef_migrations_history (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___ef_migrations_history" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM platform.__ef_migrations_history WHERE "MigrationId" = '20261226082025_InitialPlatform') THEN
        IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'platform') THEN
            CREATE SCHEMA platform;
        END IF;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM platform.__ef_migrations_history WHERE "MigrationId" = '20261226082025_InitialPlatform') THEN
    CREATE TABLE platform.feature_flags (
        id uuid NOT NULL,
        key character varying(100) NOT NULL,
        environment character varying(32) NOT NULL,
        enabled boolean NOT NULL,
        rollout_percentage integer NOT NULL,
        allowed_roles text[] NOT NULL,
        kill_switch boolean NOT NULL,
        description character varying(500),
        is_public boolean NOT NULL,
        version integer NOT NULL,
        updated_by character varying(160) NOT NULL,
        updated_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT "PK_feature_flags" PRIMARY KEY (id),
        CONSTRAINT ck_feature_flags_rollout CHECK (rollout_percentage BETWEEN 0 AND 100)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM platform.__ef_migrations_history WHERE "MigrationId" = '20261226082025_InitialPlatform') THEN
    CREATE INDEX ix_feature_flags_environment_public ON platform.feature_flags (environment, is_public);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM platform.__ef_migrations_history WHERE "MigrationId" = '20261226082025_InitialPlatform') THEN
    CREATE UNIQUE INDEX ux_feature_flags_key_environment ON platform.feature_flags (key, environment);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM platform.__ef_migrations_history WHERE "MigrationId" = '20261226082025_InitialPlatform') THEN
    INSERT INTO platform.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261226082025_InitialPlatform', '10.0.15');
    END IF;
END $EF$;
COMMIT;
