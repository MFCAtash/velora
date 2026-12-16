-- VELORA search PoC — curated set (quality ground truth).
-- Copies the *real* production read model (the seeded catalog) so Precision/Recall is measured on
-- the documents the application actually serves. Requires the `catalog` schema to be seeded.
-- The row count is reported by the runner so an empty catalog fails loudly instead of silently.

INSERT INTO poc_search.curated_vehicles
(vehicle_id, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status)
SELECT vehicle_id, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status
FROM catalog.vehicles
ON CONFLICT (vehicle_id) DO NOTHING;

INSERT INTO poc_search.curated_documents
(vehicle_id, search_text, updated_at, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status)
SELECT d.vehicle_id, d.search_text, d.updated_at, v.brand_slug, v.brand_name, v.model_slug, v.model_name, v.body_type, v.fuel_type, v.model_year, v.power_hp, v.publication_status
FROM catalog.vehicle_search_documents d
JOIN catalog.vehicles v ON v.vehicle_id = d.vehicle_id
ON CONFLICT (vehicle_id) DO NOTHING;

ANALYZE poc_search.curated_vehicles;
ANALYZE poc_search.curated_documents;