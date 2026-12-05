-- Integration-test database: same extensions/schemas as production so tests exercise real behaviour.
\connect velora_test

DO $$
DECLARE
    db_ctype text;
BEGIN
    SELECT datctype INTO db_ctype FROM pg_database WHERE datname = current_database();
    IF db_ctype IN ('C', 'POSIX') THEN
        RAISE EXCEPTION 'velora_test requires a non-C ctype (current=%).', db_ctype;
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
