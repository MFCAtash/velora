-- VELORA Search PoC — shared Persian/Unicode normalization (Option A).
-- Keep behavior identical with tools/vehicle-data/scripts/normalize.mjs::normalizeText.
-- Apply BEFORE matching, on BOTH the indexed text and the query.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION velora_normalize(input text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(
           translate(
             lower(public.unaccent(coalesce(input, ''))),
             'يكىۀةأإآؤئ',
             'یکیههههههه'
           ),
           '[' || chr(8204) || chr(8207) || chr(8206) || ']+', ' ', 'g'
         );
$$;

-- Small synonym dictionary for brand/model (not a general synonym engine for MVP).
CREATE SCHEMA IF NOT EXISTS search;

CREATE TABLE IF NOT EXISTS search.synonyms (
  term      text PRIMARY KEY,                 -- normalized term
  expansion text[] NOT NULL                   -- normalized expansions incl. Persian forms
);

TRUNCATE search.synonyms;

INSERT INTO search.synonyms (term, expansion) VALUES
  ('bmw', ARRAY['bmw', 'بی ام و', 'ب ام و']),
  ('m5',  ARRAY['m5', 'ام ۵', 'ام پنج', 'ام۵']),
  ('mercedes-benz', ARRAY['mercedes-benz', 'مرسدس', 'بنز', 'مرسدس بنز']),
  ('audi', ARRAY['audi', 'آئودی']),
  ('porsche', ARRAY['porsche', 'پورشه']),
  ('toyota', ARRAY['toyota', 'تویوتا']);
