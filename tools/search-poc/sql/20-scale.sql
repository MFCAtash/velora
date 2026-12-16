-- VELORA search PoC — synthetic scale set (latency).
-- Usage: psql -v scale=1000000 -f 20-scale.sql
-- Distribution is intentionally broad and *decorrelated*: brand/model/body/fuel/year are derived
-- from independent hash buckets, so any brand+body+fuel combination actually exists. A correlated
-- generator (brand = g%10, body = g%5) made e.g. "BMW + SUV" return no rows, which forced the
-- candidate cap to scan the whole table and distorted the latency measurement.
-- Persian-normalized brand aliases are indexed for the leading brands so Persian queries are
-- exercised at scale too.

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
     buckets AS (
         SELECT
             g,
             abs(hashtext('brand:' || g::text)) % 10 AS bi,
             abs(hashtext('model:' || g::text)) % 15 AS mi,
             abs(hashtext('body:'  || g::text)) % 5  AS boi,
             abs(hashtext('fuel:'  || g::text)) % 4  AS fi,
             abs(hashtext('year:'  || g::text)) % 7  AS yi
         FROM generate_series(1, :scale) AS g
     ),
     src AS (
         SELECT
             'syn-' || lpad(bk.g::text, 9, '0')                  AS vehicle_id,
             b.slugs[1 + bk.bi]                                  AS brand_slug,
             b.names[1 + bk.bi]                                  AS brand_name,
             m.slugs[1 + bk.mi]                                  AS model_slug,
             m.names[1 + bk.mi]                                  AS model_name,
             bo.values[1 + bk.boi]                               AS body_type,
             f.values[1 + bk.fi]                                 AS fuel_type,
             2020 + bk.yi                                        AS model_year,
             300 + (bk.g % 500)                                  AS power_hp,
             'Published'                                         AS publication_status,
             lower(
                 b.names[1 + bk.bi] || ' ' ||
                 m.names[1 + bk.mi] || ' ' ||
                 m.slugs[1 + bk.mi] || ' ' ||
                 (2020 + bk.yi)::text || ' ' ||
                 lower(bo.values[1 + bk.boi]) || ' ' ||
                 lower(f.values[1 + bk.fi]) || ' ' ||
                 b.aliases[1 + bk.bi] || ' synthetic listing ' || bk.g
             )                                                   AS search_text
         FROM buckets bk, brands b, models m, bodies bo, fuels f
     ),
     inserted AS (
         INSERT INTO poc_search.scale_vehicles
             (vehicle_id, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status)
             SELECT vehicle_id, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status
             FROM src
             RETURNING 1
     )
INSERT INTO poc_search.scale_documents
    (vehicle_id, search_text, updated_at, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status)
SELECT vehicle_id, search_text, now(), brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status
FROM src;

ANALYZE poc_search.scale_vehicles;
ANALYZE poc_search.scale_documents;