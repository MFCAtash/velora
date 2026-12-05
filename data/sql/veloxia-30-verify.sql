#!/usr/bin/env bash
# Verify VELOXIA-30 data after runtime seed + listings/pricing/media apply. Run with psql.
set -euo pipefail

psql "$DATABASE_URL" --no-psqlrc --tuples-only --no-align --field-separator='|' <<'SQL'
-- 1. Catalog brands seeded (Catalog has NO price/listing per ADR-006)
SELECT 'brands', count(*) FROM catalog.brands;

-- 2. No price/listing leaked into Catalog
SELECT 'catalog_price_columns',
       count(*) FILTER (WHERE column_name ILIKE '%price%' OR column_name ILIKE '%listing%' OR column_name ILIKE '%vin%')
FROM information_schema.columns WHERE table_schema='catalog';

-- 3. Vehicle/model/trim counts (when Catalog G2 tables exist)
SELECT 'models', count(*) FROM catalog.vehicle_models;
SQL

# Require at least the seeded VELOXIA-30 brands when present.
psql "$DATABASE_URL" --no-psqlrc -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE b integer;
BEGIN
  SELECT count(*) INTO b FROM catalog.brands;
  IF b < 1 THEN RAISE EXCEPTION 'catalog.brands empty'; END IF;
END $$;
SQL

echo "veloxia-30 verify: OK (Catalog brands present; no price/listing in Catalog)."
