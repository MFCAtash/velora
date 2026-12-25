-- Optional ops preparation for the Hangfire outbox adapter (Outbox:RelayMode=Hangfire).
-- Run as a role that may create/alter schemas (for example the database owner):
--   psql "$VELORA_DB_URL" -v ON_ERROR_STOP=1 -v app_role=<app_role> -f tools/db/prepare-hangfire-schema.sql
-- Use -v schema_name=<name> when Outbox:Hangfire:SchemaName differs from the default "hangfire".
-- The schema owner can create Hangfire's tables on first start, so a least-privilege app role
-- does not need CREATE on the database itself. Hangfire still creates and migrates its own
-- tables at runtime (PostgreSqlStorageOptions.PrepareSchemaIfNecessary = true).
\set ON_ERROR_STOP on

\if :{?schema_name}
\else
\set schema_name hangfire
\endif

SELECT format('CREATE SCHEMA IF NOT EXISTS %I', :'schema_name') \gexec

\if :{?app_role}
SELECT format('ALTER SCHEMA %I OWNER TO %I', :'schema_name', :'app_role') \gexec
\endif
