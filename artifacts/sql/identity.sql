DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'identity') THEN
        CREATE SCHEMA identity;
    END IF;
END $EF$;
CREATE TABLE IF NOT EXISTS identity.__ef_migrations_history (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___ef_migrations_history" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
        IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'identity') THEN
            CREATE SCHEMA identity;
        END IF;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    CREATE TABLE identity.one_time_tokens (
        id bigint GENERATED ALWAYS AS IDENTITY,
        purpose character varying(64) NOT NULL,
        token_hash character varying(256) NOT NULL,
        user_id uuid NOT NULL,
        expires_at timestamptz NOT NULL,
        used_at timestamptz,
        CONSTRAINT "PK_one_time_tokens" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    CREATE TABLE identity.sessions (
        id uuid NOT NULL,
        user_id uuid NOT NULL,
        token_hash character varying(256) NOT NULL,
        refresh_token_hash character varying(256) NOT NULL,
        security_stamp character varying(128) NOT NULL,
        created_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        refresh_expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        device character varying(256),
        CONSTRAINT "PK_sessions" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    CREATE INDEX ix_one_time_tokens_user_id ON identity.one_time_tokens (user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    CREATE UNIQUE INDEX ux_one_time_tokens_purpose_hash ON identity.one_time_tokens (purpose, token_hash);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    CREATE INDEX ix_sessions_user_id ON identity.sessions (user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    CREATE UNIQUE INDEX ux_sessions_refresh_token_hash ON identity.sessions (refresh_token_hash);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    CREATE UNIQUE INDEX ux_sessions_token_hash ON identity.sessions (token_hash);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206082059_InitialIdentity') THEN
    INSERT INTO identity.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261206082059_InitialIdentity', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206090026_AddIdentityAudit') THEN
    CREATE TABLE identity.audit_events (
        id bigint GENERATED ALWAYS AS IDENTITY,
        occurred_at timestamptz NOT NULL,
        actor_user_id uuid,
        action character varying(128) NOT NULL,
        resource character varying(128) NOT NULL,
        resource_id character varying(256),
        outcome character varying(64) NOT NULL,
        correlation_id character varying(128),
        ip_address character varying(64),
        previous_hash character varying(64) NOT NULL,
        event_hash character varying(64) NOT NULL,
        CONSTRAINT "PK_audit_events" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206090026_AddIdentityAudit') THEN
    CREATE INDEX ix_audit_events_occurred_at ON identity.audit_events (occurred_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206090026_AddIdentityAudit') THEN
    CREATE UNIQUE INDEX ux_audit_events_event_hash ON identity.audit_events (event_hash);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206090026_AddIdentityAudit') THEN
    INSERT INTO identity.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261206090026_AddIdentityAudit', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206092945_AddEfUser') THEN
    CREATE TABLE identity.users (
        id uuid NOT NULL,
        email character varying(320) NOT NULL,
        password_hash character varying(512),
        user_status character varying(32) NOT NULL,
        email_verified boolean NOT NULL,
        profile_level character varying(8) NOT NULL,
        display_name character varying(160) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        failed_login_attempts integer NOT NULL,
        locked_until timestamptz,
        security_stamp character varying(128),
        roles jsonb NOT NULL,
        CONSTRAINT "PK_users" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206092945_AddEfUser') THEN
    CREATE TABLE identity.user_consents (
        type character varying(64) NOT NULL,
        user_id uuid NOT NULL,
        version character varying(64) NOT NULL,
        granted boolean NOT NULL,
        at timestamptz NOT NULL,
        CONSTRAINT "PK_user_consents" PRIMARY KEY (user_id, type),
        CONSTRAINT "FK_user_consents_users_user_id" FOREIGN KEY (user_id) REFERENCES identity.users (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206092945_AddEfUser') THEN
    CREATE TABLE identity.user_mfa_factors (
        type character varying(32) NOT NULL,
        label character varying(128) NOT NULL,
        user_id uuid NOT NULL,
        protected_secret character varying(1024) NOT NULL,
        recovery_code_hashes jsonb NOT NULL,
        CONSTRAINT "PK_user_mfa_factors" PRIMARY KEY (user_id, type, label),
        CONSTRAINT "FK_user_mfa_factors_users_user_id" FOREIGN KEY (user_id) REFERENCES identity.users (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206092945_AddEfUser') THEN
    CREATE UNIQUE INDEX ux_users_email ON identity.users (email);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261206092945_AddEfUser') THEN
    INSERT INTO identity.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261206092945_AddEfUser', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261214194525_RetireIdentityAuditEvents') THEN
    DROP TABLE identity.audit_events;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261214194525_RetireIdentityAuditEvents') THEN
    INSERT INTO identity.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261214194525_RetireIdentityAuditEvents', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261218161255_AddEmailOutbox') THEN
    CREATE TABLE identity.email_outbox (
        id uuid NOT NULL,
        to_email character varying(320) NOT NULL,
        subject character varying(256) NOT NULL,
        protected_body text NOT NULL,
        created_at timestamptz NOT NULL,
        attempts integer NOT NULL DEFAULT 0,
        next_attempt_at timestamptz,
        sent_at timestamptz,
        dead_lettered_at timestamptz,
        last_error character varying(1000),
        locked_until timestamptz,
        locked_by character varying(64),
        CONSTRAINT "PK_email_outbox" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261218161255_AddEmailOutbox') THEN
    CREATE INDEX ix_email_outbox_dead_lettered ON identity.email_outbox (dead_lettered_at) WHERE dead_lettered_at IS NOT NULL;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261218161255_AddEmailOutbox') THEN
    CREATE INDEX ix_email_outbox_pending ON identity.email_outbox (created_at) WHERE sent_at IS NULL AND dead_lettered_at IS NULL;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261218161255_AddEmailOutbox') THEN
    INSERT INTO identity.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261218161255_AddEmailOutbox', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261231004357_AddMfaActivationAndConcurrency') THEN
    ALTER TABLE identity.user_mfa_factors ADD activated_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261231004357_AddMfaActivationAndConcurrency') THEN
    UPDATE identity.user_mfa_factors SET activated_at = now() WHERE activated_at IS NULL;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM identity.__ef_migrations_history WHERE "MigrationId" = '20261231004357_AddMfaActivationAndConcurrency') THEN
    INSERT INTO identity.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261231004357_AddMfaActivationAndConcurrency', '10.0.15');
    END IF;
END $EF$;
COMMIT;

