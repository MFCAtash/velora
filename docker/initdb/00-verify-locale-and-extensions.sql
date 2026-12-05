-- VELORA PostgreSQL bootstrap (runs only on a fresh data volume).
--
-- 1. Refuses to start on a C/POSIX locale: pg_trgm on Persian text needs a Unicode-aware
--    LC_CTYPE (see docs/poc/results/search-poc-report.md).
-- 2. Provisions the extensions the search and catalog modules depend on.
-- 3. Creates the per-module schemas. Tables are owned by EF Core migrations, not this script.
--
-- Sorting: the database default collation is deterministic (C.UTF-8). Persian display ordering
-- should use the ICU collation "fa-x-icu" per column/index where it matters (see ADR-005).

DO $$
DECLARE
    db_ctype text;
    db_collate text;
BEGIN
    SELECT datctype, datcollate INTO db_ctype, db_collate
    FROM pg_database
    WHERE datname = current_database();

    IF db_ctype IN ('C', 'POSIX') OR db_collate IN ('C', 'POSIX') THEN
        RAISE EXCEPTION
            'VELORA requires a non-C locale (ctype=%, collate=%). Recreate the volume with POSTGRES_INITDB_ARGS="--lc-ctype=C.UTF-8 --lc-collate=C.UTF-8".',
            db_ctype, db_collate;
    END IF;
END
$$;

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS infra;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS media;
CREATE SCHEMA IF NOT EXISTS commerce;
CREATE SCHEMA IF NOT EXISTS reporting;

COMMENT ON SCHEMA infra IS 'Platform tables: transactional outbox, inbox, idempotency keys (ADR-017).';
COMMENT ON SCHEMA catalog IS 'Catalog module: brands, models, generations, trims, specifications, media metadata.';
COMMENT ON SCHEMA identity IS 'Identity module: users, sessions, MFA factors, consents (no PII in logs).';
COMMENT ON SCHEMA media IS 'Media module: assets, licences, derivatives.';
COMMENT ON SCHEMA commerce IS 'Commerce module: listings, purchase requests, quotations, orders.';
COMMENT ON SCHEMA reporting IS 'Reporting read models (ADR-016).';

GRANT USAGE ON SCHEMA infra, catalog, identity, media, commerce, reporting TO velora;
