-- VELOXIA seed generated from vehicles.json. Run after schema.sql.
BEGIN;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('BMW', 'bmw', 'Germany') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Mercedes-Benz', 'mercedes-benz', 'Germany') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Rolls-Royce', 'rolls-royce', 'United Kingdom') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Tesla', 'tesla', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Porsche', 'porsche', 'Germany') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Maserati', 'maserati', 'Italy') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Jaguar', 'jaguar', 'United Kingdom') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Hyundai', 'hyundai', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('BYD', 'byd', 'China') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Denza', 'denza', 'China') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Xiaomi', 'xiaomi', 'China') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('Zeekr', 'zeekr', 'China') ON CONFLICT (slug) DO NOTHING;
INSERT INTO brands (name, slug, country_of_origin) VALUES ('NIO', 'nio', 'China') ON CONFLICT (slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'M5', 'm5' FROM brands WHERE slug='bmw' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'M4', 'm4' FROM brands WHERE slug='bmw' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'M3', 'm3' FROM brands WHERE slug='bmw' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'X5 M', 'x5-m' FROM brands WHERE slug='bmw' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'XM', 'xm' FROM brands WHERE slug='bmw' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'X7', 'x7' FROM brands WHERE slug='bmw' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'AMG G 63', 'amg-g-63' FROM brands WHERE slug='mercedes-benz' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'AMG GT 63', 'amg-gt-63' FROM brands WHERE slug='mercedes-benz' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'S-Class', 's-class' FROM brands WHERE slug='mercedes-benz' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Maybach GLS 600', 'maybach-gls-600' FROM brands WHERE slug='mercedes-benz' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Cullinan', 'cullinan' FROM brands WHERE slug='rolls-royce' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Spectre', 'spectre' FROM brands WHERE slug='rolls-royce' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Ghost', 'ghost' FROM brands WHERE slug='rolls-royce' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Model S', 'model-s' FROM brands WHERE slug='tesla' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Model 3', 'model-3' FROM brands WHERE slug='tesla' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Model Y', 'model-y' FROM brands WHERE slug='tesla' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, '911 GT3 RS', '911-gt3-rs' FROM brands WHERE slug='porsche' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, '911 Turbo S', '911-turbo-s' FROM brands WHERE slug='porsche' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Cayenne', 'cayenne' FROM brands WHERE slug='porsche' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'MC20', 'mc20' FROM brands WHERE slug='maserati' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'GranTurismo', 'granturismo' FROM brands WHERE slug='maserati' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'F-PACE', 'f-pace' FROM brands WHERE slug='jaguar' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Type 00', 'type-00' FROM brands WHERE slug='jaguar' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'IONIQ 5 N', 'ioniq-5-n' FROM brands WHERE slug='hyundai' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Palisade', 'palisade' FROM brands WHERE slug='hyundai' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'Yangwang U8', 'yangwang-u8' FROM brands WHERE slug='byd' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'N9', 'n9' FROM brands WHERE slug='denza' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'SU7 Ultra', 'su7-ultra' FROM brands WHERE slug='xiaomi' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, '001 FR', '001-fr' FROM brands WHERE slug='zeekr' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO models (brand_id, name, slug) SELECT id, 'ET9', 'et9' FROM brands WHERE slug='nio' ON CONFLICT (brand_id, slug) DO NOTHING;
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'bmw-m5-g90-2026', b.id, m.id, 'M5', 'm5', 2026, 'Sedan', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source (December 2026)', NULL, now(), 'Verify against official BMW catalog for exact year/trim; trim specs must not be mixed.'
  FROM brands b, models m WHERE b.slug='bmw' AND m.brand_id=b.id AND m.slug='m5'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V8 Twin-Turbo 4.4L + Electric Motor', 'PlugInHybrid', 4395, 8, 'M Steptronic 8-speed', 8, 'AWD', NULL, 717, NULL, 1000, 3.5, 250, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5096, 1970, 1510, 3005, 2435, 5, 4, NULL, 60
  FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, 18.6, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 123300, 'USD', 123300, 123300, 'US', TRUE, FALSE, 'VELOXIA source (December 2026)', 'Reference-2026; verify'
  FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Adaptive Suspension' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Compound Brakes' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Carbon-Ceramic Brakes' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Servotronic' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active M Differential' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'DSC' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M xDrive adjustable torque' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Curved Display' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'iDrive' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Apple CarPlay' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Android Auto' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Sport Seats' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'HUD' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Forward Collision Warning' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Automatic Emergency Braking' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Lane Departure Warning' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Blind Spot' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Adaptive Cruise' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'BMW M5 M5 2026', NULL, 123300, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='bmw-m5-g90-2026';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'bmw-m4-competition', b.id, m.id, 'Competition', 'competition', 2026, 'Coupe', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'RWD vs xDrive (AWD) are DIFFERENT variants; do not mix. Verify power/torque/price per variant.'
  FROM brands b, models m WHERE b.slug='bmw' AND m.brand_id=b.id AND m.slug='m4'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Inline-6 3.0L TwinPower Turbo', 'Gasoline', 3000, 6, 'M Steptronic 8-speed', 8, 'RWD', 503, NULL, 650, NULL, 3.7, 250, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-m4-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4794, 1887, 1393, 2857, NULL, 4, 2, 440, NULL
  FROM vehicles WHERE vehicle_id='bmw-m4-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-m4-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 86600, 'USD', 86600, 86600, 'US', TRUE, FALSE, 'VELOXIA source', 'RWD base; xDrive ~$91,700; verify'
  FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'ConvertedPrice', 86600, 'USD', 86600, 86600, 'US', TRUE, FALSE, 'VELOXIA source', 'Original-currency amount as published; USD is approximate conversion, not a guaranteed local sale price.'
  FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Adaptive M Suspension' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active M Differential' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Compound Brakes' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Carbon-Ceramic Brakes' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Comfort/Sport/SportPlus modes' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Curved Display' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'iDrive' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Sport Seats' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Steering' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Auto Climate' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'CarPlay' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Android Auto' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Automatic Emergency Braking' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Lane Departure' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Blind Spot' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking Sensors' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Traction Control' FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'BMW M4 Competition 2026', NULL, 86600, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='bmw-m4-competition';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'bmw-m3-competition', b.id, m.id, 'Competition', 'competition', 2026, 'Sedan', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'RWD vs xDrive distinct. Acceleration given as 0-60mph in source; not converted to 0-100.'
  FROM brands b, models m WHERE b.slug='bmw' AND m.brand_id=b.id AND m.slug='m3'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Inline-6 3.0L TwinPower Turbo', 'Gasoline', 3000, 6, 'M Steptronic 8-speed', 8, 'RWD', 503, NULL, 650, NULL, NULL, 250, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-m3-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4794, 1903, 1437, 2857, NULL, 5, 4, 480, NULL
  FROM vehicles WHERE vehicle_id='bmw-m3-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-m3-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 83000, 'USD', 83000, 83000, 'US', TRUE, FALSE, 'VELOXIA source', 'RWD ~$83k-86k; xDrive ~$88k-90k; verify'
  FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Adaptive M Suspension' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active M Differential' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Compound Brakes' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Servotronic' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Stability Control' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center Display' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'iDrive' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Sport Seats' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Auto Climate' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'CarPlay' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Android Auto' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking Sensors' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'BMW M3 Competition 2026', NULL, 83000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='bmw-m3-competition';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'bmw-x5-m-competition', b.id, m.id, 'M Competition', 'm-competition', 2026, 'SUV', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Verify year/trim; source gives 0-60mph.'
  FROM brands b, models m WHERE b.slug='bmw' AND m.brand_id=b.id AND m.slug='x5-m'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V8 Twin-Turbo 4.4L', 'Gasoline', 4395, 8, 'M Steptronic 8-speed', 8, 'AWD', 617, NULL, 750, NULL, NULL, 250, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-x5-m-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4950, 2015, 1760, 2972, NULL, 5, 5, 650, NULL
  FROM vehicles WHERE vehicle_id='bmw-x5-m-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-x5-m-competition' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 130000, 'USD', 130000, 130000, 'US', TRUE, FALSE, 'VELOXIA source', '~$130k-135k; verify'
  FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M xDrive' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active M Differential' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Adaptive M Suspension' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Brakes' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Steering' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Driving Modes' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Curved Display' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'iDrive' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Seats' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic Roof (optional)' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Harman Kardon / Bowers & Wilkins audio' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Power Trunk' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Park Assist' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Stability Control' FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'BMW X5 M M Competition 2026', NULL, 130000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='bmw-x5-m-competition';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'bmw-xm-label', b.id, m.id, 'Label', 'label', NULL, 'SUV', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Limited EV range; depends on charge & test cycle. Model year not specified in source.'
  FROM brands b, models m WHERE b.slug='bmw' AND m.brand_id=b.id AND m.slug='xm'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V8 Twin-Turbo 4.4L + Electric Motor', 'PlugInHybrid', 4395, 8, 'M Steptronic 8-speed', 8, 'AWD', NULL, 738, NULL, 1000, NULL, 250, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-xm-label' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5110, 2005, 1755, 3105, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-xm-label' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-xm-label' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 159600, 'USD', 159600, 159600, 'US', TRUE, FALSE, 'VELOXIA source', 'XM Label ~$159,600; options & delivery extra'
  FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M xDrive' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'External-chargeable battery' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'XM Cabin' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Curved Display' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'iDrive' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Luxury Seats' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '3D Interior Roof' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'M Suspension' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Brakes' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'BMW XM Label', NULL, 159600, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='bmw-xm-label';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'bmw-x7', b.id, m.id, 'xDrive40i', 'xdrive40i', 2026, 'SUV', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'xDrive40i AND M60i (V8 ~523hp, ~4.5s 0-60, ~$115-120k) are DIFFERENT trims; separate records should be created.'
  FROM brands b, models m WHERE b.slug='bmw' AND m.brand_id=b.id AND m.slug='x7'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Inline-6 3.0L Turbo', 'Gasoline', 3000, 6, '8-speed Automatic', 8, 'AWD', 375, NULL, 540, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-x7' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5180, 2000, 1835, 3105, NULL, 7, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-x7' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='bmw-x7' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 87000, 'USD', 87000, 87000, 'US', TRUE, FALSE, 'VELOXIA source', 'xDrive40i ~$87-90k; M60i ~$115-120k; verify'
  FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center Display' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'iDrive' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electric Seats' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated/Ventilated Seats' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic Roof' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Park Assist' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Air Suspension (equipped)' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Power Trunk' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '3rd Row' FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'BMW X7 xDrive40i 2026', NULL, 87000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='bmw-x7';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'mercedes-amg-g63', b.id, m.id, 'AMG', 'amg', 2026, 'SUV', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), '48V mild hybrid in new version; verify power for exact year.'
  FROM brands b, models m WHERE b.slug='mercedes-benz' AND m.brand_id=b.id AND m.slug='amg-g-63'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V8 Twin-Turbo 4.0L + 48V mild hybrid', 'Hybrid', 3996, 8, 'AMG SPEEDSHIFT 9-speed', 9, 'AWD', 577, NULL, 850, NULL, NULL, 220, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-amg-g63' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4873, 1984, 1966, 2890, NULL, 5, 5, NULL, 100
  FROM vehicles WHERE vehicle_id='mercedes-amg-g63' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-amg-g63' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 198750, 'USD', 198750, 198750, 'US', TRUE, FALSE, 'VELOXIA source', '~$198,750 + options; verify'
  FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AMG Performance 4MATIC' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '3 Locking Differentials' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '4WD' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Low-range' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Crawl Control' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Traction Control' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Independent Front Suspension' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'MBUX' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electric Seats' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated Seats' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Burmester (equipped)' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Lighting' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Mercedes-Benz AMG G 63 AMG 2026', NULL, 198750, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='mercedes-amg-g63';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'mercedes-amg-gt63-coupe', b.id, m.id, 'Coupe', 'coupe', NULL, 'Coupe', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'GT 63 COUPE (2-door) is DISTINCT from AMG GT 63 4-Door; do not mix. Approx dimensions.'
  FROM brands b, models m WHERE b.slug='mercedes-benz' AND m.brand_id=b.id AND m.slug='amg-gt-63'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V8 Twin-Turbo 4.0L', 'Gasoline', 3996, 8, 'AMG SPEEDSHIFT MCT 9-speed', 9, 'AWD', 577, NULL, 800, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4728, 1984, 1354, 2700, NULL, 2, 2, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 181350, 'USD', 181350, 181350, 'US', TRUE, FALSE, 'VELOXIA source', '~$181,350 + options; verify'
  FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AMG Performance 4MATIC+' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AMG RIDE CONTROL' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Suspension' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AMG Brakes' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electronic Differential' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AWD' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active Aero (variant)' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'MBUX' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AMG Seat/Wheel' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Climate' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'CarPlay' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Android Auto' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking Sensors' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Mercedes-Benz AMG GT 63 Coupe', NULL, 181350, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='mercedes-amg-gt63-coupe';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'mercedes-benz-s-class', b.id, m.id, 'S 500', 's-500', 2026, 'Sedan', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'S 500 AND S 580 are DIFFERENT trims; separate records. Approx dimensions.'
  FROM brands b, models m WHERE b.slug='mercedes-benz' AND m.brand_id=b.id AND m.slug='s-class'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Inline-6 3.0L Turbo + 48V mild hybrid', 'Hybrid', 2999, 6, '9G-TRONIC 9-speed', 9, 'AWD', 442, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-benz-s-class' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5180, 1954, 1503, 3106, NULL, 5, 4, 550, NULL
  FROM vehicles WHERE vehicle_id='mercedes-benz-s-class' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-benz-s-class' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 119550, 'USD', 119550, 119550, 'US', TRUE, FALSE, 'VELOXIA source', 'S 500 ~$119,550; S 580 ~$130,700 (V8 ~496hp); AMG/Maybach separate; verify'
  FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '4MATIC' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'MBUX' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'OLED Display' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Driver Display' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'HUD' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electric Seats' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Massage (equipped)' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated/Ventilated Seats' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Burmester' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Amenities' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'DISTRONIC' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Steering Assist' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active Brake Assist' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Blind Spot Assist' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Lane Keeping Assist' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Park Assist' FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Mercedes-Benz S-Class S 500 2026', NULL, 119550, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='mercedes-benz-s-class';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'mercedes-maybach-gls600', b.id, m.id, 'GLS 600', 'gls-600', 2026, 'SUV', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Approx dimensions; custom specs raise price.'
  FROM brands b, models m WHERE b.slug='mercedes-benz' AND m.brand_id=b.id AND m.slug='maybach-gls-600'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V8 Twin-Turbo 4.0L + 48V mild hybrid', 'Hybrid', 3996, 8, '9G-TRONIC 9-speed', 9, 'AWD', 550, NULL, 770, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5200, 2030, 1840, 3135, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 180000, 'USD', 180000, 180000, 'US', TRUE, FALSE, 'VELOXIA source', '~$180,000; custom orders costlier; verify'
  FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '4MATIC' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Air Suspension' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'E-ACTIVE BODY CONTROL (variant)' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Executive Electric Seats' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated/Ventilated/Massage' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Folding Table' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Fridge (custom)' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Burmester' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Display' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Leather Custom' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Adaptive Cruise' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Stability Control' FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Mercedes-Benz Maybach GLS 600 GLS 600 2026', NULL, 180000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='mercedes-maybach-gls600';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'rolls-royce-cullinan', b.id, m.id, NULL, NULL, 2026, 'SUV', 'Production', 'United Kingdom', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Custom examples exceed $500k.'
  FROM brands b, models m WHERE b.slug='rolls-royce' AND m.brand_id=b.id AND m.slug='cullinan'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V12 Twin-Turbo 6.75L', 'Gasoline', 6748, 12, '8-speed Automatic', 8, 'AWD', 563, NULL, 850, NULL, NULL, 250, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-cullinan' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5341, 2000, 1835, 3295, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-cullinan' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-cullinan' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 420000, 'USD', 420000, 420000, 'US', TRUE, FALSE, 'VELOXIA source', '~$420k 2026 US; custom >$500k; verify'
  FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Hand-built' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Natural Leather' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Wood & Metal' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Air Suspension' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Coach Doors' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Luxury Rear Seats' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Folding Table' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Bespoke' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Rolls-Royce Cullinan 2026', NULL, 420000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='rolls-royce-cullinan';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'rolls-royce-spectre', b.id, m.id, NULL, NULL, NULL, 'Coupe', 'Production', 'United Kingdom', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Range EPA depends on year/variant. Approx dimensions. Model year not specified.'
  FROM brands b, models m WHERE b.slug='rolls-royce' AND m.brand_id=b.id AND m.slug='spectre'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Dual Electric Motors', 'Electric', NULL, NULL, 'Single-speed', 1, 'AWD', 577, NULL, 900, NULL, NULL, 250, 2, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-spectre' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5453, 2080, 1560, 3210, NULL, 4, 2, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-spectre' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, 102, NULL, NULL, 'EPA (as stated; year/variant dependent)', NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-spectre' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 400000, 'USD', 400000, 400000, 'US', TRUE, FALSE, 'VELOXIA source', '~$400-450k US; Bespoke+; verify'
  FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Hand-built' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Starlight Roof' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electric Seats' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Smart Suspension' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Quiet Cabin' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Bespoke' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Rolls-Royce Spectre', NULL, 400000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='rolls-royce-spectre';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'rolls-royce-ghost-series-ii', b.id, m.id, NULL, NULL, NULL, 'Sedan', 'Production', 'United Kingdom', NULL, 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Approx dimensions. Model year not specified.'
  FROM brands b, models m WHERE b.slug='rolls-royce' AND m.brand_id=b.id AND m.slug='ghost'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V12 Twin-Turbo 6.75L', 'Gasoline', 6748, 12, '8-speed Automatic', 8, 'AWD', 563, NULL, 850, NULL, NULL, 250, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5545, 2000, 1570, 3295, NULL, 5, 4, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 350000, 'USD', 350000, 350000, NULL, TRUE, FALSE, 'VELOXIA source', '~$350-400k; Black Badge +custom; verify'
  FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Hand-built' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Natural Leather' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Wood & Metal' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Planar Suspension' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Starlight Custom Roof' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Luxury Rear Seats' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Bespoke' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Rolls-Royce Ghost', NULL, 350000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='rolls-royce-ghost-series-ii';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'tesla-model-s-plaid', b.id, m.id, 'Plaid', 'plaid', NULL, 'Sedan', 'Production', NULL, 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Verify current configuration & price sheet. Model year not specified.'
  FROM brands b, models m WHERE b.slug='tesla' AND m.brand_id=b.id AND m.slug='model-s'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Tri-Motor Electric', 'Electric', NULL, NULL, 'Single-speed', 1, 'AWD', 1020, NULL, NULL, NULL, 1.99, 322, 3, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-s-plaid' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5021, 1987, 1431, 2960, NULL, 5, 4, NULL, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-s-plaid' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, 593, NULL, 'EPA ~368mi; conditions/config dependent', NULL, 250, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-s-plaid' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 109990, 'USD', 109990, 109990, 'US', TRUE, FALSE, 'VELOXIA source', 'Historical Plaid ~$109,990; current price must be verified'
  FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center + Rear Display' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Yoke or Round Wheel' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Tesla Software' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'OTA' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Navigation' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multiple Cameras' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electric Seats' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Glass Roof' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Automatic Emergency Braking' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Forward Collision Warning' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Lane Departure' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Blind Spot' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Autopilot' FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Tesla Model S Plaid', NULL, 109990, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='tesla-model-s-plaid';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'tesla-model-3-performance', b.id, m.id, 'Performance', 'performance', NULL, 'Sedan', 'Production', NULL, NULL, 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Official power not uniform across markets. Width no mirrors. Model year/market not specified.'
  FROM brands b, models m WHERE b.slug='tesla' AND m.brand_id=b.id AND m.slug='model-3'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Dual-Motor Electric', 'Electric', NULL, NULL, 'Single-speed', 1, 'AWD', NULL, NULL, NULL, NULL, NULL, NULL, 2, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-3-performance' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4721, 1930, 1430, 2875, NULL, 5, 4, NULL, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-3-performance' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, 497, NULL, 'EPA ~309mi; conditions dependent', NULL, 250, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-3-performance' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 56000, 'USD', 56000, 56000, NULL, TRUE, FALSE, 'VELOXIA source', '~$56-57k; tax/market/equipment change final; verify'
  FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '15.4" Center Display' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Display (equipped)' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Seats' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Suspension' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Enhanced Brakes' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'OTA' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic Cameras' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Glass Roof' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Tesla Model 3 Performance', NULL, 56000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='tesla-model-3-performance';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'tesla-model-y-juniper', b.id, m.id, NULL, NULL, 2026, 'SUV', 'Production', NULL, NULL, 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Juniper is a known refreshed-generation project name, NOT a confirmed separate retail trim. RWD vs AWD distinct. Width no mirrors. Final price must be updated.'
  FROM brands b, models m WHERE b.slug='tesla' AND m.brand_id=b.id AND m.slug='model-y'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Single or Dual Motor', 'Electric', NULL, NULL, 'Single-speed', 1, 'RWD', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-y-juniper' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4790, 1982, 1624, 2890, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-y-juniper' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, 'varies by version/test cycle', NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='tesla-model-y-juniper' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 39990, 'USD', 39990, 39990, NULL, TRUE, FALSE, 'VELOXIA source', 'Base ~$39,990; Premium ~$45,990+; Performance ~$57,990; verify'
  FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center Display' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Display (equipped)' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electric Seats' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Glass Roof' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Software/OTA' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Navigation' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic Cameras' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Front+Rear Cargo' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Auto Climate' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Supercharger access (supported markets)' FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Tesla Model Y 2026', NULL, 39990, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='tesla-model-y-juniper';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'porsche-911-gt3-rs', b.id, m.id, 'GT3 RS', 'gt3-rs', NULL, 'Coupe', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Approx dimensions. Model year not specified.'
  FROM brands b, models m WHERE b.slug='porsche' AND m.brand_id=b.id AND m.slug='911-gt3-rs'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Naturally-Aspirated Flat-6 4.0L', 'Gasoline', 3996, 6, 'PDK 7-dual-clutch', 7, 'RWD', 518, NULL, 465, NULL, NULL, 296, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4572, 1900, 1322, 2457, NULL, 2, 2, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 241000, 'USD', 241000, 241000, 'US', TRUE, FALSE, 'VELOXIA source', '~$241-250k US; order/inventory may raise; verify'
  FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active Aero' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Large Rear Wing' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'DRS' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Track Suspension' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Brakes' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Locking Rear Differential' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Light Wheels' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Tires' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Bucket Seat' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Driver-focused Cabin' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Readout' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Wheel' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Porsche Stability Management' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Track Mode' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Carbon/Clubsport (optional)' FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Porsche 911 GT3 RS GT3 RS', NULL, 241000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='porsche-911-gt3-rs';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'porsche-911-turbo-s', b.id, m.id, 'Turbo S', 'turbo-s', 2027, 'Coupe', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Specs vary by generation; ''new reference 2027'' in source. Approx dimensions; limited cargo.'
  FROM brands b, models m WHERE b.slug='porsche' AND m.brand_id=b.id AND m.slug='911-turbo-s'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Turbocharged Flat-6', 'Gasoline', NULL, 6, 'PDK 8-speed', 8, 'AWD', 701, NULL, NULL, NULL, 2.5, 322, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-911-turbo-s' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4550, 1900, 1300, 2450, NULL, 4, 2, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-911-turbo-s' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-911-turbo-s' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 270000, 'USD', 270000, 270000, 'US', TRUE, FALSE, 'VELOXIA source', '~$270k base 2027; model year & options matter; verify'
  FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'PCM' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Seat' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active Suspension' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'PCCB (optional)' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active Aero' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Porsche Stability Management' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Porsche 911 Turbo S Turbo S 2027', NULL, 270000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='porsche-911-turbo-s';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'porsche-cayenne-turbo-gt', b.id, m.id, 'Turbo GT', 'turbo-gt', NULL, 'SUV', 'Production', 'Germany', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Approx dimensions. Model year not specified.'
  FROM brands b, models m WHERE b.slug='porsche' AND m.brand_id=b.id AND m.slug='cayenne'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V8 Twin-Turbo 4.0L', 'Gasoline', 3996, 8, 'Tiptronic S 8-speed', 8, 'AWD', 650, NULL, 850, NULL, NULL, 306, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4940, 1995, 1636, 2895, NULL, NULL, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 214800, 'USD', 214800, 214800, 'US', TRUE, FALSE, 'VELOXIA source', '~$214,800 MSRP US; equipped >$230k; verify'
  FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Porsche Active Suspension Management' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Stability Control' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AWD' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Brake' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Steering (variant)' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Chassis' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Seat' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'PCM' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated Seats' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Race-Tex/Leather (package)' FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Porsche Cayenne Turbo GT', NULL, 214800, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='porsche-cayenne-turbo-gt';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'maserati-mc20-cielo', b.id, m.id, 'Cielo', 'cielo', NULL, 'Convertible', 'Production', 'Italy', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Model year not specified; width no mirrors.'
  FROM brands b, models m WHERE b.slug='maserati' AND m.brand_id=b.id AND m.slug='mc20'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V6 Nettuno Twin-Turbo 3.0L', 'Gasoline', 2992, 6, 'Dual-Clutch 8-speed', 8, 'RWD', 621, NULL, 730, NULL, NULL, 320, NULL, NULL
  FROM vehicles WHERE vehicle_id='maserati-mc20-cielo' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4669, 1966, 1224, 2700, NULL, 2, 2, 100, NULL
  FROM vehicles WHERE vehicle_id='maserati-mc20-cielo' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='maserati-mc20-cielo' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 250000, 'USD', 250000, 250000, 'US', TRUE, FALSE, 'VELOXIA source', '~$250-270k US; order/options; verify'
  FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Carbon Monocoque' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electrochromic Glass Roof' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Suspension' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Brakes' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Driving Modes' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Stability Control' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center+Driver Display' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Maserati Intelligent Assistant' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sonus Faber (variant)' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Seat' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '2-person' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'CarPlay' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic Roof' FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Maserati MC20 Cielo', NULL, 250000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='maserati-mc20-cielo';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'maserati-granturismo-trofeo', b.id, m.id, 'Trofeo', 'trofeo', 2026, 'Coupe', 'Production', 'Italy', 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), NULL
  FROM brands b, models m WHERE b.slug='maserati' AND m.brand_id=b.id AND m.slug='granturismo'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V6 Nettuno Twin-Turbo 3.0L', 'Gasoline', 2992, 6, 'ZF 8-speed Auto', 8, 'AWD', 542, NULL, 650, NULL, 3.5, 320, NULL, NULL
  FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4959, 1957, 1353, 2929, NULL, 4, 2, NULL, NULL
  FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 185000, 'USD', 185000, 185000, 'US', TRUE, FALSE, 'VELOXIA source', '~$185k base 2026; options; verify'
  FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Leather Cabin' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center+Driver Display' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Maserati Intelligent Assistant' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sonus Faber' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electronic Suspension' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electronic Limited-Slip Differential' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Q4' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'GT/Sport/Corsa modes' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated Seat' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Maserati GranTurismo Trofeo 2026', NULL, 185000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='maserati-granturismo-trofeo';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'jaguar-f-pace-svr', b.id, m.id, 'SVR', 'svr', NULL, 'SUV', 'Discontinued', 'United Kingdom', NULL, 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Historical price for end SVR575; current production stock must be verified. Model year not specified.'
  FROM brands b, models m WHERE b.slug='jaguar' AND m.brand_id=b.id AND m.slug='f-pace'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Supercharged V8 5.0L', 'Gasoline', 5000, 8, '8-speed Auto', 8, 'AWD', 575, NULL, 700, NULL, NULL, 286, NULL, NULL
  FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4747, 1936, 1664, 2874, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 92000, 'USD', 92000, 92000, NULL, TRUE, FALSE, 'VELOXIA source', 'Historical end-of-life SVR ~$92-96k; check current model/stock; used conditional; verify'
  FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Adaptive Dynamics' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Suspension' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Stability Control' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Enhanced Brakes' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'AWD' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Dynamic Mode' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Seat' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Windsor Leather' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Pivi Pro' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Meridian' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'SVR Wheel' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated/Ventilated Seats (equipped)' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic Roof' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360 Camera' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Jaguar F-PACE SVR', NULL, 92000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='jaguar-f-pace-svr';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'jaguar-type-00-concept', b.id, m.id, 'Concept', 'concept', NULL, 'Coupe', 'Concept', 'United Kingdom', NULL, 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Concept unveiled 2024; Electric Luxury GT Concept. Motor/power/torque/battery/range/charge/charging/weight/dims for PRODUCTION version UNKNOWN. NOT mass-produced/orderable. Display ''Concept / Future Models''; do not show an estimated price as official.'
  FROM brands b, models m WHERE b.slug='jaguar' AND m.brand_id=b.id AND m.slug='type-00'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, NULL, 'Electric', NULL, NULL, NULL, NULL, 'Unknown', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='jaguar-type-00-concept' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='jaguar-type-00-concept' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='jaguar-type-00-concept' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', NULL, 'USD', NULL, NULL, NULL, FALSE, TRUE, 'VELOXIA source', 'Concept; NO official sale price'
  FROM vehicles WHERE vehicle_id='jaguar-type-00-concept';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'New Jaguar Design Language' FROM vehicles WHERE vehicle_id='jaguar-type-00-concept';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Minimal Future GT' FROM vehicles WHERE vehicle_id='jaguar-type-00-concept';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Concept Cabin' FROM vehicles WHERE vehicle_id='jaguar-type-00-concept';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Special Materials' FROM vehicles WHERE vehicle_id='jaguar-type-00-concept';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Dedicated Lights' FROM vehicles WHERE vehicle_id='jaguar-type-00-concept';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Jaguar Type 00 Concept', NULL, NULL, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='jaguar-type-00-concept';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'hyundai-ioniq5n', b.id, m.id, 'N', 'n', 2026, 'Crossover', 'Production', NULL, 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Verify exact power modes.'
  FROM brands b, models m WHERE b.slug='hyundai' AND m.brand_id=b.id AND m.slug='ioniq-5-n'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Dual Permanent-Magnet Synchronous Motors', 'Electric', NULL, NULL, 'Single-speed', 1, 'AWD', 601, NULL, 740, NULL, NULL, NULL, 2, NULL
  FROM vehicles WHERE vehicle_id='hyundai-ioniq5n' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4715, 1940, 1585, 3000, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='hyundai-ioniq5n' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, 84, 356, NULL, 'EPA ~221mi; ~800V; conditions', 10.9, NULL, 18
  FROM vehicles WHERE vehicle_id='hyundai-ioniq5n' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 59900, 'USD', 59900, 59900, 'US', TRUE, FALSE, 'VELOXIA source', '~$59,900 MSRP US 2026'
  FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'HTRAC AWD' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'N Grin Boost' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'N e-Shift' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'N Active Sound+' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Battery Thermal Management' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Brakes' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'N Stability Control' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Track Mode' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center Display' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'N Seat' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Navigation' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'CarPlay' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Android Auto' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Hyundai SmartSense' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Climate' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking' FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Hyundai IONIQ 5 N N 2026', NULL, 59900, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='hyundai-ioniq5n';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'hyundai-palisade', b.id, m.id, NULL, NULL, 2026, 'SUV', 'Production', NULL, 'US', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Gasoline AND Hybrid are DIFFERENT variants; separate records. FWD vs HTRAC AWD. Hybrid ~329hp. Consumption differs.'
  FROM brands b, models m WHERE b.slug='hyundai' AND m.brand_id=b.id AND m.slug='palisade'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'V6 3.5L', 'Gasoline', 3470, 6, '8-speed Automatic', 8, 'FWD', 287, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='hyundai-palisade' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5060, 1980, NULL, 2970, NULL, 8, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='hyundai-palisade' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, NULL, NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='hyundai-palisade' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 39435, 'USD', 39435, 39435, 'US', TRUE, FALSE, 'VELOXIA source', 'Gas $39,435-54,560; Hybrid $44,160-56,780; pre-tax/delivery; hybrid is SEPARATE variant; verify'
  FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '12.3" Display' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Navigation' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'CarPlay' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Android Auto' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Heated/Ventilated Seats (equipped)' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Power Trunk' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '3rd Row' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear/360 Camera' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic Roof (equipped)' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Hyundai SmartSense' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Pre-collision Braking' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Blind-spot' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Lane Keeping/Following' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Smart Cruise Control' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Traffic Alert' FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Hyundai Palisade 2026', NULL, 39435, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='hyundai-palisade';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'byd-yangwang-u8', b.id, m.id, NULL, NULL, NULL, 'SUV', 'Production', 'China', 'CN', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Blade LFP battery ~49-56.6kWh by variant. Power ''claimed'' ~1180-1197. Converted price not US MSRP; no import/tax.'
  FROM brands b, models m WHERE b.slug='byd' AND m.brand_id=b.id AND m.slug='yangwang-u8'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, '2.0L Turbo range-extender + 4 Electric Motors', 'Hybrid', NULL, NULL, 'Quad-motor', NULL, 'AWD', 1197, NULL, NULL, NULL, 3.6, 200, 4, 'EREV'
  FROM vehicles WHERE vehicle_id='byd-yangwang-u8' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5319, 2050, 1930, 3050, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='byd-yangwang-u8' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, 49, 1205, NULL, 'CLTC combined ~1000-1205km as stated', NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='byd-yangwang-u8' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 140000, 'USD', 140000, 140000, 'CN', TRUE, FALSE, 'VELOXIA source', '~1,008,000 CNY; ~$140-155k CONVERTED, NOT US MSRP; verify'
  FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'ConvertedPrice', 1008000, 'CNY', 1008000, 140000, 'CN', TRUE, FALSE, 'VELOXIA source', 'Original-currency amount as published; USD is approximate conversion, not a guaranteed local sale price.'
  FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Independent 4-Motor' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Torque Control' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Off-road' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Advanced Suspension' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'DiPilot' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Environmental Sensors' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'LiDAR (equipped)' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi Displays' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Luxury Cabin' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Electric' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '360' FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'BYD Yangwang U8', NULL, 140000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='byd-yangwang-u8';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'denza-n9', b.id, m.id, NULL, NULL, NULL, 'SUV', 'Production', 'China', 'CN', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'BYD subsidiary; China main market. Battery ~46.9/75.3kWh by variant. Exact power/trim varies.'
  FROM brands b, models m WHERE b.slug='denza' AND m.brand_id=b.id AND m.slug='n9'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, '2.0L Turbo + multiple Electric Motors', 'Hybrid', NULL, NULL, 'Multi-motor', NULL, 'AWD', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'PlugInHybrid'
  FROM vehicles WHERE vehicle_id='denza-n9' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5258, 2030, 1830, 3125, NULL, 6, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='denza-n9' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, 46.9, NULL, NULL, 'CLTC by trim/cycle', NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='denza-n9' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 57000, 'USD', 57000, 57000, 'CN', TRUE, FALSE, 'VELOXIA source', '~389,800 CNY (some 2026 ~409,800+); ~$57-62k no import/tax; verify'
  FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'ConvertedPrice', 389800, 'CNY', 389800, 57000, 'CN', TRUE, FALSE, 'VELOXIA source', 'Original-currency amount as published; USD is approximate conversion, not a guaranteed local sale price.'
  FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Cabin' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi Displays' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Luxury Rear Seats' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Advanced ADAS' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sensors' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'LiDAR (equipped)' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Smart Suspension' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Panoramic' FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Denza N9', NULL, 57000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='denza-n9';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'xiaomi-su7-ultra', b.id, m.id, 'Ultra', 'ultra', NULL, 'Sedan', 'Production', 'China', 'CN', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Initial-offering China price. High-performance Li-ion + high-voltage; capacity/range by variant.'
  FROM brands b, models m WHERE b.slug='xiaomi' AND m.brand_id=b.id AND m.slug='su7-ultra'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Tri-Motor Electric', 'Electric', NULL, NULL, 'Single-speed', 1, 'AWD', 1527, NULL, NULL, NULL, NULL, 350, 3, NULL
  FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5115, 1970, 1465, 3000, NULL, 5, 4, NULL, NULL
  FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, 'by variant/cycle', NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 73000, 'USD', 73000, 73000, 'CN', TRUE, FALSE, 'VELOXIA source', '~529,900 CNY; ~$73-76k converted, NOT US MSRP; verify'
  FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'ConvertedPrice', 529900, 'CNY', 529900, 73000, 'CN', TRUE, FALSE, 'VELOXIA source', 'Original-currency amount as published; USD is approximate conversion, not a guaranteed local sale price.'
  FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Xiaomi HyperOS' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center Display' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Cabin' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Xiaomi Ecosystem' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Environmental Sensors' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'LiDAR (equipped)' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Active Aero' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Brakes' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Seat' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'OTA' FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Xiaomi SU7 Ultra Ultra', NULL, 73000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='xiaomi-su7-ultra';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'zeekr-001-fr', b.id, m.id, 'FR', 'fr', NULL, 'ShootingBrake', 'Production', 'China', 'CN', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Initial-offering China price; verify price/stock.'
  FROM brands b, models m WHERE b.slug='zeekr' AND m.brand_id=b.id AND m.slug='001-fr'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Quad-Motor Electric', 'Electric', NULL, NULL, 'Single-speed', 1, 'AWD', 1265, NULL, NULL, NULL, NULL, NULL, 4, NULL
  FROM vehicles WHERE vehicle_id='zeekr-001-fr' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 4955, 1999, 1545, 2999, NULL, 5, 5, NULL, NULL
  FROM vehicles WHERE vehicle_id='zeekr-001-fr' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, 'CLTC by configuration', NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='zeekr-001-fr' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 105000, 'USD', 105000, 105000, 'CN', TRUE, FALSE, 'VELOXIA source', '~769,000 CNY; ~$105-110k converted; verify'
  FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'ConvertedPrice', 769000, 'CNY', 769000, 105000, 'CN', TRUE, FALSE, 'VELOXIA source', 'Original-currency amount as published; USD is approximate conversion, not a guaranteed local sale price.'
  FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Quad Motor' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Independent Torque' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Performance Suspension' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Enhanced Brakes' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Stability Control' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Cabin' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Center Display' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Sport Seat' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Parking' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Navigation' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'Zeekr 001 FR FR', NULL, 105000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='zeekr-001-fr';
INSERT INTO vehicles (vehicle_id, brand_id, model_id, trim_name, trim_slug, model_year, body_type, production_status, country_of_origin, market_country, verification_status, needs_verification, source_name, price_source, last_updated, notes)
  SELECT 'nio-et9', b.id, m.id, NULL, NULL, NULL, 'Sedan', 'Production', 'China', 'CN', 'Pending', TRUE, 'VELOXIA source', NULL, now(), 'Fast charge + NIO battery swap in compatible network. CLTC range by config.'
  FROM brands b, models m WHERE b.slug='nio' AND m.brand_id=b.id AND m.slug='et9'
  ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_powertrain (vehicle_id, engine_type, fuel_type, displacement_cc, cylinder_count, transmission, transmission_speeds, drivetrain, max_power_hp, combined_power_hp, max_torque_nm, combined_torque_nm, acceleration_0_100_s, top_speed_kph, electric_motor_count, hybrid_architecture)
  SELECT id, 'Dual-Motor Electric', 'Electric', NULL, NULL, 'Single-speed', 1, 'AWD', 697, NULL, NULL, NULL, NULL, NULL, 2, NULL
  FROM vehicles WHERE vehicle_id='nio-et9' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_dimensions (vehicle_id, length_mm, width_mm, height_mm, wheelbase_mm, curb_weight_kg, passenger_capacity, door_count, cargo_l, fuel_tank_l)
  SELECT id, 5325, 2016, 1620, 3250, NULL, 4, 4, NULL, NULL
  FROM vehicles WHERE vehicle_id='nio-et9' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_efficiency (vehicle_id, battery_kwh, electric_range_km, combined_range_km, range_cycle, ac_charging_kw, dc_charging_kw, charging_10_80_min)
  SELECT id, NULL, NULL, NULL, 'CLTC by configuration', NULL, NULL, NULL
  FROM vehicles WHERE vehicle_id='nio-et9' ON CONFLICT (vehicle_id) DO NOTHING;
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'BasePrice', 108000, 'USD', 108000, 108000, 'CN', TRUE, FALSE, 'VELOXIA source', '~788,000 CNY; ~$108-112k converted; no import/tax/local; verify'
  FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_prices (vehicle_id, price_kind, amount, original_currency, original_amount, usd_amount, market_country, is_estimated, is_concept_no_price, price_source, note)
  SELECT id, 'ConvertedPrice', 788000, 'CNY', 788000, 108000, 'CN', TRUE, FALSE, 'VELOXIA source', 'Original-currency amount as published; USD is approximate conversion, not a guaranteed local sale price.'
  FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '900V Architecture' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Battery Swap' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Smart Suspension' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Steering' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Stability Control' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Environmental Sensors' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'ADAS' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', '4-Seat Executive' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Advanced Rear Seats' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Multi-zone Climate' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Digital Display' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Premium Audio' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO vehicle_features (vehicle_id, category, name) SELECT id, 'feature', 'Rear Entertainment' FROM vehicles WHERE vehicle_id='nio-et9';
INSERT INTO listings (vehicle_id, title, description, price_usd, currency, status, condition, contact_preference)
  SELECT id, 'NIO ET9', NULL, 108000, 'USD', 'Draft', 'New', 'request_quote'
  FROM vehicles WHERE vehicle_id='nio-et9';
COMMIT;
