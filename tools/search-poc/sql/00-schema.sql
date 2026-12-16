-- VELORA search PoC — schema (ADR-005).
-- Keeps the production read model tables and the same trigram/FTS expression indexes the
-- migration creates:
--   catalog.vehicles                  → poc_search.<set>_vehicles
--   catalog.vehicle_search_documents  → poc_search.<set>_documents
--
-- Two isolated sets are kept so quality (curated, 29 real rows) is never diluted by the synthetic
-- scale set: `curated_*` holds the real read model, `scale_*` holds N synthetic rows.
-- The follow-up measurement duplicated the filter columns onto the document (single-table) to
-- drop the join; a parity probe then showed production's join + candidate cap performs the same,
-- so the production port keeps the join and needs no migration.

DROP SCHEMA IF EXISTS poc_search CASCADE;
CREATE SCHEMA poc_search;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE poc_search.curated_vehicles
(
    vehicle_id         varchar(120) PRIMARY KEY,
    brand_slug         text    NOT NULL,
    brand_name         text    NOT NULL,
    model_slug         text    NOT NULL,
    model_name         text    NOT NULL,
    body_type          text    NOT NULL,
    fuel_type          text    NOT NULL,
    model_year         integer NOT NULL,
    power_hp           integer NULL,
    publication_status text    NOT NULL
);

CREATE TABLE poc_search.curated_documents
(
    vehicle_id         varchar(120) PRIMARY KEY REFERENCES poc_search.curated_vehicles (vehicle_id) ON DELETE CASCADE,
    search_text        text        NOT NULL,
    updated_at         timestamptz NOT NULL,
    brand_slug         text        NOT NULL,
    brand_name         text        NOT NULL,
    model_slug         text        NOT NULL,
    model_name         text        NOT NULL,
    body_type          text        NOT NULL,
    fuel_type          text        NOT NULL,
    model_year         integer     NOT NULL,
    power_hp           integer     NULL,
    publication_status text        NOT NULL
);

CREATE TABLE poc_search.scale_vehicles (LIKE poc_search.curated_vehicles INCLUDING ALL);
CREATE TABLE poc_search.scale_documents (LIKE poc_search.curated_documents INCLUDING ALL);
ALTER TABLE poc_search.scale_documents
    ADD CONSTRAINT fk_scale_documents_vehicle
        FOREIGN KEY (vehicle_id) REFERENCES poc_search.scale_vehicles (vehicle_id) ON DELETE CASCADE;

-- Same expression indexes as catalog migration 20261216064843_AddVehicleSearchReadModel.
CREATE INDEX ix_poc_curated_text_trgm ON poc_search.curated_documents USING GIN (search_text gin_trgm_ops);
CREATE INDEX ix_poc_curated_text_fts ON poc_search.curated_documents USING GIN (to_tsvector('simple', search_text));
CREATE INDEX ix_poc_scale_text_trgm ON poc_search.scale_documents USING GIN (search_text gin_trgm_ops);
CREATE INDEX ix_poc_scale_text_fts ON poc_search.scale_documents USING GIN (to_tsvector('simple', search_text));

CREATE INDEX ix_poc_curated_brand ON poc_search.curated_vehicles (brand_slug);
CREATE INDEX ix_poc_curated_body ON poc_search.curated_vehicles (body_type);
CREATE INDEX ix_poc_curated_fuel ON poc_search.curated_vehicles (fuel_type);
CREATE INDEX ix_poc_curated_status ON poc_search.curated_vehicles (publication_status);
CREATE INDEX ix_poc_scale_brand ON poc_search.scale_vehicles (brand_slug);
CREATE INDEX ix_poc_scale_body ON poc_search.scale_vehicles (body_type);
CREATE INDEX ix_poc_scale_fuel ON poc_search.scale_vehicles (fuel_type);
CREATE INDEX ix_poc_scale_status ON poc_search.scale_vehicles (publication_status);

-- Filter columns live on the document so search is single-table (no planner-hostile join).
CREATE INDEX ix_poc_curated_doc_brand ON poc_search.curated_documents (brand_slug);
CREATE INDEX ix_poc_curated_doc_body ON poc_search.curated_documents (body_type);
CREATE INDEX ix_poc_curated_doc_fuel ON poc_search.curated_documents (fuel_type);
CREATE INDEX ix_poc_curated_doc_status ON poc_search.curated_documents (publication_status);
CREATE INDEX ix_poc_scale_doc_brand ON poc_search.scale_documents (brand_slug);
CREATE INDEX ix_poc_scale_doc_body ON poc_search.scale_documents (body_type);
CREATE INDEX ix_poc_scale_doc_fuel ON poc_search.scale_documents (fuel_type);
CREATE INDEX ix_poc_scale_doc_status ON poc_search.scale_documents (publication_status);