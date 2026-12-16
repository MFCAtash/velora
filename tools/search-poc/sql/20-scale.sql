-- VELORA search PoC — synthetic scale set (latency).
-- Usage: psql -v scale=1000000 -f 20-scale.sql
-- Distribution is intentionally broad (10 brands, ~uniform): a brand query matches ~1/10 of the
-- table, which is the realistic worst case for the COUNT(*) the endpoint runs. Persian-normalized
-- brand aliases are indexed for the leading brands so Persian queries are exercised at scale too.

WITH brands AS (
    SELECT
        ARRAY['BMW', 'Mercedes-Benz', 'Porsche', 'Tesla', 'Toyota', 'Audi', 'Hyundai', 'Rolls-Royce', 'Maserati', 'Jaguar'] AS names,
        ARRAY['bmw', 'mercedes-benz', 'porsche', 'tesla', 'toyota', 'audi', 'hyundai', 'rolls-royce', 'maserati', 'jaguar'] AS slugs,
        ARRAY['بی ام و ب ام و', 'مرسدس بنز بنز', 'پورشه', '', 'رولز رویس', '', '', 'رولز رویس', 'مازراتی', ''] AS aliases
),
     models AS (
         SELECT ARRAY['M5', 'X5', '911', 'Cayenne', 'Model 3', 'Model Y', 'Land Cruiser', 'RS6', 'IONIQ 5', 'Cullinan', 'Ghost', 'Ghibli', 'F-PACE', 'S-Class', 'X7'] AS names,
                ARRAY['m5', 'x5', '911', 'cayenne', 'model-3', 'model-y', 'land-cruiser', 'rs6', 'ioniq-5', 'cullinan', 'ghost', 'ghibli', 'f-pace', 's-class', 'x7'] AS slugs
     ),
     bodies AS (
         SELECT ARRAY['Sedan', 'SUV', 'Coupe', 'Crossover', 'Wagon'] AS values
     ),
     fuels AS (
         SELECT ARRAY['Petrol', 'Electric', 'Plug-in Hybrid', 'Hybrid'] AS values
     ),
     src AS (
         SELECT
             'syn-' || lpad(g::text, 9, '0') AS vehicle_id,
             b.slugs[1 + (g % 10)]            AS brand_slug,
             b.names[1 + (g % 10)]            AS brand_name,
             m.slugs[1 + (g % 15)]            AS model_slug,
             m.names[1 + (g % 15)]            AS model_name,
             bo.values[1 + (g % 5)]           AS body_type,
             f.values[1 + (g % 4)]            AS fuel_type,
             2020 + (g % 7)                   AS model_year,
             300 + (g % 500)                  AS power_hp,
             'Published'                      AS publication_status,
             lower(
                 b.names[1 + (g % 10)] || ' ' ||
                 m.names[1 + (g % 15)] || ' ' ||
                 m.slugs[1 + (g % 15)] || ' ' ||
                 (2020 + (g % 7))::text || ' ' ||
                 lower(bo.values[1 + (g % 5)]) || ' ' ||
                 lower(f.values[1 + (g % 4)]) || ' ' ||
                 b.aliases[1 + (g % 10)] || ' synthetic listing ' || g
             )                                AS search_text
         FROM generate_series(1, :scale) AS g, brands b, models m, bodies bo, fuels f
     ),
     inserted AS (
         INSERT INTO poc_search.scale_vehicles
             (vehicle_id, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status)
             SELECT vehicle_id, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status
             FROM src
             RETURNING 1
     )
INSERT INTO poc_search.scale_documents (vehicle_id, search_text, updated_at)
SELECT vehicle_id, search_text, now()
FROM src;

ANALYZE poc_search.scale_vehicles;
ANALYZE poc_search.scale_documents;