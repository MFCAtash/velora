-- VELORA Search PoC — schema + sample + synthetic scale data (Option A).
-- Run AFTER velora_normalize.sql.

DROP TABLE IF EXISTS search.documents;

CREATE TABLE search.documents (
  id          bigint PRIMARY KEY,
  kind        text NOT NULL,                 -- 'brand' | 'model' | 'listing'
  title       text NOT NULL,
  subtitle    text,
  brand       text,
  body_type   text,
  color       text,
  price_amount numeric,
  has_image   boolean NOT NULL DEFAULT true
);

ALTER TABLE search.documents
  ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple', velora_normalize(title || ' ' || coalesce(subtitle, '')))
  ) STORED;

CREATE INDEX ix_search_documents_vector ON search.documents USING gin (search_vector);
CREATE INDEX ix_search_documents_trgm   ON search.documents USING gin (velora_normalize(title) gin_trgm_ops);
CREATE INDEX ix_search_documents_brand  ON search.documents (brand);
CREATE INDEX ix_search_documents_body   ON search.documents (body_type);
CREATE INDEX ix_search_documents_price  ON search.documents (price_amount);

-- Real-shaped sample (mirrors data/seed + Persian variants + intentional typos + ~20% no-image).
INSERT INTO search.documents (id, kind, title, subtitle, brand, body_type, color, price_amount, has_image) VALUES
  (1, 'model', 'BMW M5',                 'G90 · M5 · Plug-in Hybrid', 'BMW', 'Sedan', 'سفید', 639000, true),
  (2, 'model', 'بی‌ام‌و ام ۵',            'بی ام و M5',                'BMW', 'Sedan', 'سفید', 639000, true),
  (3, 'model', 'ب ام و m5 2026',         'BMW M5 G90',                'BMW', 'Sedan', 'مشکی', 639000, false),
  (4, 'model', 'بیع ام و',               'غلط املایی BMW',            'BMW', 'Sedan', 'سفید', 639000, true),  -- typo
  (5, 'model', 'BMW i5',                 'G60 · eDrive40',            'BMW', 'Sedan', 'آبی',  0,     true),
  (6, 'model', 'Audi RS6 Avant',         'C8',                        'Audi', 'Wagon', 'خاکستری', 545000, true),
  (7, 'model', 'Porsche 911',            '992 · Carrera',             'Porsche', 'Coupe', 'قرمز', 512000, true),
  (8, 'model', 'Toyota Land Cruiser',    'J300 · GR Sport',           'Toyota', 'SUV', 'سفید', 0,     true),
  (9, 'model', 'Mercedes-Benz GLE',      'V167 · GLE 450',            'Mercedes-Benz', 'SUV', 'مشکی', 0, false),
  (10, 'model','شاسی بلند آلمانی',        'SUV German',                'Mercedes-Benz', 'SUV', 'سفید', 0, true);

-- Synthetic scale (set SCALE to 1000000 for p95 testing; here default small).

INSERT INTO search.documents (id, kind, title, subtitle, brand, body_type, color, price_amount, has_image)
SELECT
  100 + g,
  'listing',
  (ARRAY['BMW','Audi','Porsche','Toyota','Mercedes-Benz'])[1 + (g % 5)] || ' ' ||
    (ARRAY['M5','RS6','911','Land Cruiser','GLE','X5','Q7','Cayenne'])[1 + (g % 8)],
  'Synthetic listing #' || g,
  (ARRAY['BMW','Audi','Porsche','Toyota','Mercedes-Benz'])[1 + (g % 5)],
  (ARRAY['Sedan','SUV','Coupe','Wagon'])[1 + (g % 4)],
  (ARRAY['سفید','مشکی','قرمز','آبی','خاکستری'])[1 + (g % 5)],
  (300000 + (g % 400) * 1000),
  (g % 5 <> 0)                               -- ~20% no image
FROM generate_series(1, 2000) AS g;

ANALYZE search.documents;
