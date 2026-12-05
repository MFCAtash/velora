-- VELORA Search PoC — query set (subset of §4; full set = 30 real queries).
-- Run after seed-search.sql. Wrap each in EXPLAIN (ANALYZE, BUFFERS) for regression tracking.

-- Q1 BMW M5 -> expect BMW M5 top-3
SELECT id, title FROM search.documents
WHERE search_vector @@ plainto_tsquery('simple', velora_normalize('BMW M5'))
   OR velora_normalize(title) % velora_normalize('BMW M5')
ORDER BY similarity(velora_normalize(title), velora_normalize('BMW M5')) DESC
LIMIT 10;

-- Q2 'بی ام و ام ۵' -> same result
SELECT id, title FROM search.documents
WHERE search_vector @@ plainto_tsquery('simple', velora_normalize('بی ام و ام ۵'))
   OR velora_normalize(title) % velora_normalize('بی ام و ام ۵')
ORDER BY similarity(velora_normalize(title), velora_normalize('بی ام و ام ۵')) DESC
LIMIT 10;

-- Q3 'ب ام و m5 2026' -> same result
SELECT id, title FROM search.documents
WHERE search_vector @@ plainto_tsquery('simple', velora_normalize('ب ام و m5 2026'))
   OR velora_normalize(title) % velora_normalize('ب ام و m5 2026')
ORDER BY similarity(velora_normalize(title), velora_normalize('ب ام و m5 2026')) DESC
LIMIT 10;

-- Q4 'بیع ام و' (typo) -> same result top-5
SELECT id, title FROM search.documents
WHERE velora_normalize(title) % velora_normalize('بیع ام و')
ORDER BY similarity(velora_normalize(title), velora_normalize('بیع ام و')) DESC
LIMIT 5;

-- Q5 filters: white + under 500,000 -> structured filters, not free text
SELECT id, title, color, price_amount FROM search.documents
WHERE velora_normalize(coalesce(color, '')) = velora_normalize('سفید')
  AND (price_amount IS NULL OR price_amount < 500000)
ORDER BY price_amount ASC NULLS LAST
LIMIT 10;

-- Q6 'شاسی بلند آلمانی' -> German SUV brands
SELECT id, title, brand FROM search.documents
WHERE body_type = 'SUV'
  AND brand IN ('BMW', 'Audi', 'Mercedes-Benz', 'Porsche')
  AND (search_vector @@ plainto_tsquery('simple', velora_normalize('شاسی بلند'))
       OR velora_normalize(title || ' ' || coalesce(subtitle, '')) % velora_normalize('شاسی بلند'))
ORDER BY similarity(velora_normalize(title), velora_normalize('شاسی بلند')) DESC
LIMIT 10;

-- p95 probe on full table
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, title FROM search.documents
WHERE search_vector @@ plainto_tsquery('simple', velora_normalize('BMW M5'))
   OR velora_normalize(title) % velora_normalize('BMW M5')
ORDER BY similarity(velora_normalize(title), velora_normalize('BMW M5')) DESC
LIMIT 10;
