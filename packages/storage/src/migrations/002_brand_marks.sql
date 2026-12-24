CREATE TABLE IF NOT EXISTS brand_marks (
  brand_slug TEXT NOT NULL REFERENCES brands(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('logo', 'icon')),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  bytes BLOB NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/svg+xml', 'image/png', 'image/jpeg', 'image/webp', 'image/avif')),
  source_url TEXT CHECK (source_url IS NULL OR source_url LIKE 'https://%'),
  created_at TEXT NOT NULL CHECK (length(trim(created_at)) >= 10),
  PRIMARY KEY (brand_slug, role)
);
