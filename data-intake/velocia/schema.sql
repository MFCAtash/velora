-- ============================================================
-- VELOXIA — Premium Global Automotive Catalog (30 vehicles)
-- Normalized multi-table PostgreSQL schema for a web shop + sale listings.
-- Version reference: December 2026. Currency: USD (also keep original currency).
-- Honesty: unknown values are NULL. provenance.verification_status defaults to 'Pending'.
-- No invented data. Prices are "as-published reference", NOT guaranteed final sale price.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE vehicle_production_status AS ENUM ('Production', 'Limited', 'Concept', 'Discontinued', 'Unknown');
CREATE TYPE vehicle_fuel_type AS ENUM ('Gasoline', 'Diesel', 'Hybrid', 'PlugInHybrid', 'Electric', 'Hydrogen', 'Unknown');
CREATE TYPE vehicle_drivetrain AS ENUM ('RWD', 'FWD', 'AWD', '4WD', 'Unknown');
CREATE TYPE vehicle_body_type AS ENUM ('Sedan', 'Coupe', 'SUV', 'Crossover', 'Convertible', 'ShootingBrake', 'Unknown');
CREATE TYPE listing_status AS ENUM ('Draft', 'Review', 'Published', 'Paused', 'Sold', 'Archived');
CREATE TYPE verification_status AS ENUM ('Verified', 'PartiallyVerified', 'Pending', 'Unverified');
CREATE TYPE image_angle AS ENUM (
  'front-34', 'rear-34', 'side', 'front', 'rear',
  'interior-dashboard', 'interior-front-seats', 'interior-rear-seats',
  'trunk', 'engine', 'badge', 'detail', 'wheel', 'other'
);

-- ---------- Brands ----------
CREATE TABLE brands (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  country_of_origin TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Models ----------
CREATE TABLE models (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id      UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brand_id, slug)
);

-- ---------- Generations ----------
CREATE TABLE generations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id      UUID NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  name          TEXT,                 -- e.g. G90, 992, Series II, Juniper, ...
  year_from     INT,
  year_to       INT
);

-- ---------- Vehicles (a concrete brand+model+generation+trim+year combination; the sellable unit) ----------
CREATE TABLE vehicles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      TEXT NOT NULL UNIQUE,            -- stable slug id, e.g. bmw-m5-g90-2026
  brand_id        UUID NOT NULL REFERENCES brands(id),
  model_id        UUID NOT NULL REFERENCES models(id),
  generation_id   UUID REFERENCES generations(id),
  trim_name       TEXT,                             -- e.g. Competition, Label, Plaid, Ultra, ...
  trim_slug       TEXT,
  model_year      INT,
  body_type       vehicle_body_type NOT NULL DEFAULT 'Unknown',
  production_status vehicle_production_status NOT NULL DEFAULT 'Unknown',
  country_of_origin TEXT,
  manufacturing_country TEXT,
  market_country  TEXT,                             -- market this price/spec refers to (e.g. US, CN, Global)
  -- provenance / data quality
  verification_status verification_status NOT NULL DEFAULT 'Pending',
  needs_verification  BOOLEAN NOT NULL DEFAULT TRUE,
  source_name       TEXT,
  source_url        TEXT,
  price_source      TEXT,
  price_verified_at TIMESTAMPTZ,
  verified_at       TIMESTAMPTZ,
  last_updated      TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Powertrain / engine ----------
CREATE TABLE vehicle_powertrain (
  vehicle_id      UUID PRIMARY KEY REFERENCES vehicles(id) ON DELETE CASCADE,
  engine_type     TEXT,                             -- 'V8 Twin-Turbo + Electric Motor', 'Electric', ...
  fuel_type       vehicle_fuel_type NOT NULL DEFAULT 'Unknown',
  displacement_cc INT,
  cylinder_count  INT,
  engine_config   TEXT,                             -- Inline, V, Flat, ...
  turbo_type      TEXT,
  electric_motor_count INT,
  hybrid_architecture TEXT,
  transmission    TEXT,
  transmission_speeds INT,
  drivetrain      vehicle_drivetrain NOT NULL DEFAULT 'Unknown',
  max_power_hp    NUMERIC,
  max_power_kw    NUMERIC,
  max_torque_nm   NUMERIC,
  combined_power_hp NUMERIC,
  combined_torque_nm NUMERIC,
  acceleration_0_100_s NUMERIC,
  top_speed_kph   NUMERIC
);

-- ---------- Dimensions & capacity ----------
CREATE TABLE vehicle_dimensions (
  vehicle_id      UUID PRIMARY KEY REFERENCES vehicles(id) ON DELETE CASCADE,
  length_mm       INT,
  width_mm        INT,
  height_mm       INT,
  wheelbase_mm    INT,
  curb_weight_kg  INT,
  gross_vehicle_weight_kg INT,
  passenger_capacity INT,
  door_count      INT,
  cargo_l         NUMERIC,
  fuel_tank_l     NUMERIC,
  towing_capacity_kg INT
);

-- ---------- Energy / efficiency ----------
CREATE TABLE vehicle_efficiency (
  vehicle_id      UUID PRIMARY KEY REFERENCES vehicles(id) ON DELETE CASCADE,
  fuel_consumption_city NUMERIC,
  fuel_consumption_highway NUMERIC,
  fuel_consumption_combined NUMERIC,
  consumption_unit TEXT,                            -- L/100km or kWh/100km
  consumption_kwh_100km NUMERIC,
  co2_g_km        NUMERIC,
  battery_kwh     NUMERIC,                          -- usable or gross as stated; see notes
  electric_range_km NUMERIC,
  combined_range_km NUMERIC,
  range_cycle     TEXT,                             -- EPA / WLTP / CLTC (NOT directly comparable)
  ac_charging_kw  NUMERIC,
  dc_charging_kw  NUMERIC,
  charging_time_min INT,
  charging_10_80_min INT
);

-- ---------- Features (generic key/value; categories per user spec F/G/H/E) ----------
CREATE TABLE vehicle_features (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  category        TEXT NOT NULL,                    -- suspension|brake|safety|comfort|tech|audio|...
  name            TEXT NOT NULL,
  value           TEXT
);

-- ---------- Pricing: keep THREE separate prices (per Velora intake standard) ----------
CREATE TABLE vehicle_prices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  price_kind      TEXT NOT NULL,                    -- BasePrice | MarketPrice | EstimatedLandedPrice | MSRP | ConvertedPrice | DealerPrice
  amount          NUMERIC,                          -- NULL = no official price (e.g. concept)
  original_currency TEXT,                           -- ISO 4217 (e.g. USD, CNY)
  original_amount NUMERIC,
  usd_amount      NUMERIC,                          -- converted/approx; NOT a guaranteed local sale price
  exchange_rate   NUMERIC,
  market_country  TEXT,
  tax_included    BOOLEAN,
  is_estimated    BOOLEAN NOT NULL DEFAULT TRUE,
  is_concept_no_price BOOLEAN NOT NULL DEFAULT FALSE,
  price_source    TEXT,
  price_updated_at TIMESTAMPTZ,
  note            TEXT
);

-- ---------- Images ----------
CREATE TABLE vehicle_images (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      UUID REFERENCES vehicles(id) ON DELETE SET NULL,  -- NULL = unassigned until review
  storage_key     TEXT NOT NULL,                    -- original path / object key
  web_url         TEXT,
  angle           image_angle NOT NULL DEFAULT 'other',
  sort_order      INT NOT NULL DEFAULT 0,
  is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
  alt_text        TEXT,
  credit          TEXT,
  license         TEXT,
  license_expires_at TIMESTAMPTZ,
  source_url      TEXT,
  original_width  INT,
  original_height INT,
  sha256          TEXT,
  matched_by_review BOOLEAN NOT NULL DEFAULT FALSE, -- whether a human verified car<->image match
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Sale listings (a shop ad for a vehicle; one or many per vehicle) ----------
CREATE TABLE listings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  description     TEXT,
  price_usd       NUMERIC,
  currency        TEXT NOT NULL DEFAULT 'USD',
  status          listing_status NOT NULL DEFAULT 'Draft',
  condition       TEXT,                             -- New | Used | Certified
  location        TEXT,
  seller_name     TEXT,
  contact_preference TEXT,
  published_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_vehicles_brand ON vehicles(brand_id);
CREATE INDEX idx_vehicles_model ON vehicles(model_id);
CREATE INDEX idx_vehicles_vehicle_id ON vehicles(vehicle_id);
CREATE INDEX idx_features_vehicle ON vehicle_features(vehicle_id);
CREATE INDEX idx_prices_vehicle ON vehicle_prices(vehicle_id);
CREATE INDEX idx_images_vehicle ON vehicle_images(vehicle_id);
CREATE INDEX idx_listings_vehicle ON listings(vehicle_id);
CREATE INDEX idx_listings_status ON listings(status);
