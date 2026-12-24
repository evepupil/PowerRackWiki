CREATE TABLE IF NOT EXISTS schema_metadata (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  schema_version INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS brands (
  slug TEXT PRIMARY KEY CHECK (length(trim(slug)) > 0),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  country_code TEXT NOT NULL CHECK (length(country_code) = 2),
  regions_json TEXT NOT NULL,
  default_unit_system TEXT NOT NULL CHECK (default_unit_system IN ('imperial', 'metric')),
  ingest_mode TEXT NOT NULL CHECK (ingest_mode IN ('shopify_json', 'shopify_plus_page', 'manual_verified')),
  website_url TEXT NOT NULL CHECK (website_url LIKE 'https://%'),
  has_affiliate INTEGER NOT NULL CHECK (has_affiliate IN (0, 1)),
  affiliate_note TEXT,
  summary TEXT,
  last_verified_at TEXT NOT NULL CHECK (length(trim(last_verified_at)) = 10)
);

CREATE TABLE IF NOT EXISTS rack_series (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
  brand_slug TEXT NOT NULL REFERENCES brands(slug) ON UPDATE CASCADE ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  generation TEXT NOT NULL CHECK (length(trim(generation)) > 0),
  tube_front_mm REAL NOT NULL CHECK (tube_front_mm >= 30 AND tube_front_mm <= 120),
  tube_side_mm REAL NOT NULL CHECK (tube_side_mm >= 30 AND tube_side_mm <= 120),
  tube_width_nominal TEXT NOT NULL CHECK (length(trim(tube_width_nominal)) > 0),
  steel_gauge TEXT,
  wall_thickness_mm REAL CHECK (wall_thickness_mm IS NULL OR (wall_thickness_mm >= 1 AND wall_thickness_mm <= 12)),
  hole_diameter_mm REAL NOT NULL CHECK (hole_diameter_mm >= 10 AND hole_diameter_mm <= 35),
  hole_diameter_nominal TEXT NOT NULL CHECK (length(trim(hole_diameter_nominal)) > 0),
  hole_clearance_mm REAL NOT NULL CHECK (hole_clearance_mm >= 0 AND hole_clearance_mm <= 5),
  hole_spacing_main_mm REAL NOT NULL CHECK (hole_spacing_main_mm >= 20 AND hole_spacing_main_mm <= 120),
  hole_spacing_bench_mm REAL CHECK (hole_spacing_bench_mm IS NULL OR (hole_spacing_bench_mm >= 10 AND hole_spacing_bench_mm <= 100)),
  hole_faces INTEGER NOT NULL CHECK (hole_faces IN (2, 4)),
  has_keyhole_slots INTEGER NOT NULL CHECK (has_keyhole_slots IN (0, 1)),
  keyhole_pin_mm REAL CHECK (
    (has_keyhole_slots = 1 AND keyhole_pin_mm IS NOT NULL AND keyhole_pin_mm >= 6 AND keyhole_pin_mm <= 30)
    OR (has_keyhole_slots = 0 AND keyhole_pin_mm IS NULL)
  ),
  hardware_bolt_nominal TEXT,
  predecessor_series_id TEXT REFERENCES rack_series(id) ON UPDATE CASCADE ON DELETE SET NULL,
  confidence TEXT NOT NULL CHECK (confidence IN ('official_spec', 'caliper_measured', 'community_verified', 'estimated')),
  source_url TEXT NOT NULL CHECK (source_url LIKE 'https://%'),
  source_kind TEXT NOT NULL CHECK (source_kind IN ('official', 'caliper', 'retailer', 'community')),
  last_verified_at TEXT NOT NULL CHECK (length(trim(last_verified_at)) = 10),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_rack_series_brand_slug ON rack_series(brand_slug);

CREATE TABLE IF NOT EXISTS rack_models (
  slug TEXT PRIMARY KEY CHECK (length(trim(slug)) > 0),
  series_id TEXT NOT NULL REFERENCES rack_series(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  brand_slug TEXT NOT NULL REFERENCES brands(slug) ON UPDATE CASCADE ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  structure_type TEXT NOT NULL CHECK (structure_type IN ('four_post', 'six_post', 'half_rack', 'wall_mount', 'flat_foot', 'folding_wall')),
  availability TEXT NOT NULL CHECK (availability IN ('current', 'discontinued', 'upcoming')),
  release_year INTEGER CHECK (release_year IS NULL OR (release_year >= 1990 AND release_year <= 2100)),
  inside_width_mm REAL CHECK (inside_width_mm IS NULL OR (inside_width_mm >= 700 AND inside_width_mm <= 1500)),
  outside_width_mm REAL CHECK (outside_width_mm IS NULL OR (outside_width_mm >= 800 AND outside_width_mm <= 1700)),
  has_bottom_gusset INTEGER NOT NULL CHECK (has_bottom_gusset IN (0, 1)),
  gusset_blocked_holes INTEGER NOT NULL CHECK (
    gusset_blocked_holes >= 0 AND gusset_blocked_holes <= 12
    AND (has_bottom_gusset = 1 OR gusset_blocked_holes = 0)
  ),
  is_proprietary_frame INTEGER NOT NULL CHECK (is_proprietary_frame IN (0, 1)),
  weight_capacity_kg REAL CHECK (weight_capacity_kg IS NULL OR (weight_capacity_kg > 0 AND weight_capacity_kg <= 5000)),
  anchor_required INTEGER NOT NULL CHECK (anchor_required IN (0, 1)),
  summary_fact TEXT,
  missing_fields_json TEXT,
  confidence TEXT NOT NULL CHECK (confidence IN ('official_spec', 'caliper_measured', 'community_verified', 'estimated')),
  source_url TEXT NOT NULL CHECK (source_url LIKE 'https://%'),
  source_kind TEXT NOT NULL CHECK (source_kind IN ('official', 'caliper', 'retailer', 'community')),
  last_verified_at TEXT NOT NULL CHECK (length(trim(last_verified_at)) = 10),
  image_sha256 TEXT CHECK (image_sha256 IS NULL OR (length(image_sha256) = 64 AND image_sha256 NOT GLOB '*[^0-9a-f]*')),
  image_public_path TEXT,
  image_alt TEXT,
  CHECK (inside_width_mm IS NULL OR outside_width_mm IS NULL OR outside_width_mm > inside_width_mm)
);

CREATE INDEX IF NOT EXISTS idx_rack_models_series_id ON rack_models(series_id);
CREATE INDEX IF NOT EXISTS idx_rack_models_brand_slug ON rack_models(brand_slug);

CREATE TABLE IF NOT EXISTS rack_variants (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
  model_slug TEXT NOT NULL REFERENCES rack_models(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (length(trim(label)) > 0),
  height_mm REAL NOT NULL CHECK (height_mm >= 1500 AND height_mm <= 3200),
  height_nominal TEXT NOT NULL CHECK (length(trim(height_nominal)) > 0),
  depth_mm REAL NOT NULL CHECK (depth_mm >= 200 AND depth_mm <= 2500),
  depth_nominal TEXT NOT NULL CHECK (length(trim(depth_nominal)) > 0),
  footprint_depth_mm REAL CHECK (footprint_depth_mm IS NULL OR (footprint_depth_mm >= 300 AND footprint_depth_mm <= 3000)),
  colors_json TEXT NOT NULL,
  bundle_type TEXT NOT NULL CHECK (bundle_type IN ('rack_only', 'with_pullup', 'with_lat_pulldown', 'with_functional_trainer', 'bundle')),
  msrp_cents INTEGER CHECK (msrp_cents IS NULL OR msrp_cents >= 0),
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD')),
  product_url TEXT NOT NULL CHECK (product_url LIKE 'https://%'),
  sku TEXT,
  last_verified_at TEXT NOT NULL CHECK (length(trim(last_verified_at)) = 10)
);

CREATE INDEX IF NOT EXISTS idx_rack_variants_model_slug ON rack_variants(model_slug);

CREATE TABLE IF NOT EXISTS attachments (
  slug TEXT PRIMARY KEY CHECK (length(trim(slug)) > 0),
  brand_slug TEXT NOT NULL REFERENCES brands(slug) ON UPDATE CASCADE ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category TEXT NOT NULL CHECK (category IN ('j_cup', 'spotter_arms', 'safety_straps', 'dip_attachment', 'landmine', 'weight_horn', 'jammer_arms', 'leg_roller')),
  mount_type TEXT NOT NULL CHECK (mount_type IN ('pin_only', 'wrap_3_side', 'wrap_4_side', 'bolt_on', 'keyhole', 'span_crossmember', 'proprietary')),
  pin_diameter_mm REAL CHECK (pin_diameter_mm IS NULL OR (pin_diameter_mm >= 6 AND pin_diameter_mm <= 35)),
  pin_diameter_nominal TEXT,
  pin_count INTEGER NOT NULL CHECK (pin_count >= 0 AND pin_count <= 8),
  pin_center_span_mm REAL CHECK (pin_center_span_mm IS NULL OR (pin_center_span_mm > 0 AND pin_center_span_mm <= 1000)),
  target_tube_front_mm REAL CHECK (target_tube_front_mm IS NULL OR (target_tube_front_mm >= 30 AND target_tube_front_mm <= 120)),
  target_tube_side_mm REAL CHECK (target_tube_side_mm IS NULL OR (target_tube_side_mm >= 30 AND target_tube_side_mm <= 120)),
  target_tube_nominal TEXT,
  target_inside_width_mm REAL CHECK (target_inside_width_mm IS NULL OR (target_inside_width_mm >= 700 AND target_inside_width_mm <= 1500)),
  requires_4_sided_holes INTEGER NOT NULL CHECK (requires_4_sided_holes IN (0, 1)),
  uhmw_lined INTEGER NOT NULL CHECK (uhmw_lined IN (0, 1)),
  is_safety_critical INTEGER NOT NULL CHECK (is_safety_critical IN (0, 1)),
  downgrade_single_pin_ok INTEGER NOT NULL CHECK (downgrade_single_pin_ok IN (0, 1)),
  weight_capacity_kg REAL CHECK (weight_capacity_kg IS NULL OR (weight_capacity_kg > 0 AND weight_capacity_kg <= 3000)),
  msrp_cents INTEGER CHECK (msrp_cents IS NULL OR msrp_cents >= 0),
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD')),
  regions_json TEXT NOT NULL,
  product_url TEXT NOT NULL CHECK (product_url LIKE 'https://%'),
  availability TEXT NOT NULL CHECK (availability IN ('current', 'discontinued', 'upcoming')),
  confidence TEXT NOT NULL CHECK (confidence IN ('official_spec', 'caliper_measured', 'community_verified', 'estimated')),
  source_url TEXT NOT NULL CHECK (source_url LIKE 'https://%'),
  source_kind TEXT NOT NULL CHECK (source_kind IN ('official', 'caliper', 'retailer', 'community')),
  last_verified_at TEXT NOT NULL CHECK (length(trim(last_verified_at)) = 10),
  notes TEXT,
  missing_fields_json TEXT,
  image_sha256 TEXT CHECK (image_sha256 IS NULL OR (length(image_sha256) = 64 AND image_sha256 NOT GLOB '*[^0-9a-f]*')),
  image_public_path TEXT,
  image_alt TEXT,
  CHECK (pin_count < 2 OR pin_center_span_mm IS NOT NULL),
  CHECK (pin_count < 1 OR pin_diameter_mm IS NOT NULL),
  CHECK (is_safety_critical = 0 OR downgrade_single_pin_ok = 0)
);

CREATE INDEX IF NOT EXISTS idx_attachments_brand_slug ON attachments(brand_slug);
CREATE INDEX IF NOT EXISTS idx_attachments_category ON attachments(category);

CREATE TABLE IF NOT EXISTS compatibility_overrides (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
  rack_series_id TEXT NOT NULL REFERENCES rack_series(id) ON UPDATE CASCADE ON DELETE CASCADE,
  rack_model_slug TEXT REFERENCES rack_models(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  attachment_slug TEXT NOT NULL REFERENCES attachments(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('L1_exact_fit', 'L2_minor_play', 'L3_adapter_required', 'L4_incompatible')),
  reason_code TEXT NOT NULL CHECK (length(trim(reason_code)) > 0),
  recommended_shim_mm REAL CHECK (recommended_shim_mm IS NULL OR (recommended_shim_mm > 0 AND recommended_shim_mm <= 10)),
  adapter_note TEXT,
  safety_warning_code TEXT CHECK (safety_warning_code IS NULL OR safety_warning_code IN ('safety_critical_play_verify_rating', 'safety_critical_adapter_load_limit')),
  explanation TEXT NOT NULL CHECK (length(trim(explanation)) > 0),
  confidence TEXT NOT NULL CHECK (confidence IN ('official_spec', 'caliper_measured', 'community_verified', 'estimated')),
  source_url TEXT NOT NULL CHECK (source_url LIKE 'https://%'),
  source_kind TEXT NOT NULL CHECK (source_kind IN ('official', 'caliper', 'retailer', 'community')),
  last_verified_at TEXT NOT NULL CHECK (length(trim(last_verified_at)) = 10)
);

CREATE INDEX IF NOT EXISTS idx_compat_overrides_series ON compatibility_overrides(rack_series_id);
CREATE INDEX IF NOT EXISTS idx_compat_overrides_attachment ON compatibility_overrides(attachment_slug);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('brand', 'rack_series', 'rack_model', 'rack_variant', 'attachment', 'compatibility_override')),
  entity_id TEXT NOT NULL CHECK (length(trim(entity_id)) > 0),
  field_name TEXT NOT NULL CHECK (length(trim(field_name)) > 0),
  source_url TEXT NOT NULL CHECK (source_url LIKE 'https://%'),
  source_kind TEXT NOT NULL CHECK (source_kind IN ('official', 'caliper', 'retailer', 'community')),
  confidence TEXT NOT NULL CHECK (confidence IN ('official_spec', 'caliper_measured', 'community_verified', 'estimated')),
  checked_at TEXT NOT NULL CHECK (length(trim(checked_at)) = 10),
  excerpt TEXT,
  raw_value TEXT
);

CREATE INDEX IF NOT EXISTS idx_sources_entity ON sources(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_sources_checked_at ON sources(checked_at);

CREATE TABLE IF NOT EXISTS images (
  sha256 TEXT PRIMARY KEY CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  bytes BLOB NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  source_url TEXT CHECK (source_url IS NULL OR source_url LIKE 'https://%'),
  created_at TEXT NOT NULL CHECK (length(trim(created_at)) >= 10)
);
