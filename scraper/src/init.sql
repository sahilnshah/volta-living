CREATE TABLE IF NOT EXISTS platforms (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(50) UNIQUE NOT NULL,
    priority    INTEGER NOT NULL DEFAULT 1,
    scrape_cadence_hours INTEGER NOT NULL DEFAULT 24,
    base_url    TEXT NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS categories (
    id          SERIAL PRIMARY KEY,
    platform_id INTEGER NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
    category_l1 VARCHAR(100) NOT NULL,
    category_l2 VARCHAR(100) NOT NULL,
    url_path    TEXT NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE(platform_id, category_l2)
);

CREATE TABLE IF NOT EXISTS products (
    id                SERIAL PRIMARY KEY,
    product_id        VARCHAR(255) NOT NULL,
    platform_id       INTEGER NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
    name              TEXT NOT NULL,
    brand_name        VARCHAR(255) NOT NULL DEFAULT '',
    product_url       TEXT NOT NULL,
    variant_parent_id VARCHAR(255),
    variant_type      VARCHAR(100),
    image_url_primary TEXT,
    dimensions_cm     VARCHAR(255),
    weight_kg         NUMERIC(8,2),
    material_raw      TEXT,
    first_seen_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(product_id, platform_id)
);

CREATE TABLE IF NOT EXISTS scrape_runs (
    id                SERIAL PRIMARY KEY,
    platform_id       INTEGER NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
    started_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at      TIMESTAMPTZ,
    status            VARCHAR(20) NOT NULL DEFAULT 'running',
    scraper_method    VARCHAR(20),
    categories_scraped INTEGER NOT NULL DEFAULT 0,
    products_found    INTEGER NOT NULL DEFAULT 0,
    error_message     TEXT,
    duration_seconds  NUMERIC(10,2)
);

CREATE TABLE IF NOT EXISTS product_snapshots (
    id                SERIAL PRIMARY KEY,
    product_id_fk     INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    category_id       INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    scrape_run_id     INTEGER NOT NULL REFERENCES scrape_runs(id) ON DELETE CASCADE,
    rank_current      INTEGER NOT NULL,
    organic_rank      INTEGER,
    sponsored_flag    BOOLEAN NOT NULL DEFAULT FALSE,
    price_current     NUMERIC(10,2) NOT NULL,
    price_rrp         NUMERIC(10,2),
    price_tier        VARCHAR(10) NOT NULL CHECK (price_tier IN ('LOW', 'MID', 'HIGH', 'PREMIUM')),
    review_count      INTEGER NOT NULL DEFAULT 0,
    review_rating     NUMERIC(3,2) NOT NULL DEFAULT 0.0,
    delivery_days_min INTEGER,
    delivery_days_max INTEGER,
    delivery_badge    VARCHAR(100),
    oos_flag          BOOLEAN NOT NULL DEFAULT FALSE,
    buy_box_winner    VARCHAR(255),
    image_count       INTEGER NOT NULL DEFAULT 0,
    image_urls        JSONB NOT NULL DEFAULT '[]'::JSONB,
    style_tag         VARCHAR(50),
    style_confidence  NUMERIC(4,3),
    scrape_timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oos_events (
    id                  SERIAL PRIMARY KEY,
    product_id_fk       INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    first_detected_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_detected_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    consecutive_scrapes INTEGER NOT NULL DEFAULT 1,
    alert_sent          BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_snapshots_product_id_fk ON product_snapshots(product_id_fk);
CREATE INDEX IF NOT EXISTS idx_snapshots_category_id ON product_snapshots(category_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_scrape_timestamp ON product_snapshots(scrape_timestamp);
CREATE INDEX IF NOT EXISTS idx_snapshots_rank_current ON product_snapshots(rank_current);
CREATE INDEX IF NOT EXISTS idx_snapshots_price_tier ON product_snapshots(price_tier);
CREATE INDEX IF NOT EXISTS idx_snapshots_oos_flag ON product_snapshots(oos_flag) WHERE oos_flag = TRUE;
CREATE INDEX IF NOT EXISTS idx_snapshots_style_tag ON product_snapshots(style_tag);
CREATE INDEX IF NOT EXISTS idx_snapshots_sponsored_flag ON product_snapshots(sponsored_flag);

-- Rank delta: compare current rank to 7 days ago (all fields dashboard needs)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_rank_delta AS
SELECT
    ps.product_id_fk,
    ps.category_id,
    ps.rank_current,
    prev.rank_current AS rank_7d_ago,
    COALESCE(prev.rank_current, 0) - ps.rank_current AS rank_delta_7d,
    ps.price_current,
    ps.price_tier,
    ps.review_count,
    ps.review_rating,
    ps.delivery_days_min,
    ps.delivery_badge,
    ps.style_tag,
    ps.sponsored_flag,
    ps.oos_flag,
    ps.image_count,
    ps.scrape_timestamp,
    p.product_id,
    p.name,
    p.brand_name,
    p.product_url,
    p.image_url_primary,
    c.category_l1,
    c.category_l2,
    pl.name AS platform_name
FROM product_snapshots ps
JOIN products p ON p.id = ps.product_id_fk
JOIN categories c ON c.id = ps.category_id
JOIN platforms pl ON pl.id = p.platform_id
LEFT JOIN LATERAL (
    SELECT ps2.rank_current
    FROM product_snapshots ps2
    WHERE ps2.product_id_fk = ps.product_id_fk
      AND ps2.category_id = ps.category_id
      AND ps2.scrape_timestamp <= ps.scrape_timestamp - INTERVAL '6 days'
    ORDER BY ps2.scrape_timestamp DESC
    LIMIT 1
) prev ON TRUE
WHERE ps.scrape_timestamp = (
    SELECT MAX(ps3.scrape_timestamp) FROM product_snapshots ps3
    WHERE ps3.product_id_fk = ps.product_id_fk AND ps3.category_id = ps.category_id
);

-- Review velocity: new reviews in last 30 days
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_review_velocity AS
SELECT
    ps.product_id_fk,
    ps.category_id,
    ps.review_count AS current_reviews,
    COALESCE(prev.review_count, 0) AS reviews_30d_ago,
    COALESCE(ps.review_count, 0) - COALESCE(prev.review_count, 0) AS review_velocity_30d
FROM product_snapshots ps
LEFT JOIN LATERAL (
    SELECT ps2.review_count
    FROM product_snapshots ps2
    WHERE ps2.product_id_fk = ps.product_id_fk
      AND ps2.scrape_timestamp <= ps.scrape_timestamp - INTERVAL '29 days'
    ORDER BY ps2.scrape_timestamp DESC
    LIMIT 1
) prev ON TRUE
WHERE ps.scrape_timestamp = (
    SELECT MAX(ps3.scrape_timestamp) FROM product_snapshots ps3
    WHERE ps3.product_id_fk = ps.product_id_fk
);

-- Rank 30-day rolling average
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_rank_30d_avg AS
SELECT
    product_id_fk,
    category_id,
    AVG(rank_current)::FLOAT AS rank_30d_avg
FROM product_snapshots
WHERE scrape_timestamp >= NOW() - INTERVAL '30 days'
GROUP BY product_id_fk, category_id;

-- White space matrix: style x price band counts in top 30
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_white_space AS
SELECT
    c.category_l2,
    pl.name AS platform_name,
    ps.style_tag,
    ps.price_tier,
    COUNT(*) AS product_count,
    CASE
        WHEN COUNT(*) <= 2 THEN 'opportunity'
        WHEN COUNT(*) <= 5 THEN 'thin'
        ELSE 'crowded'
    END AS white_space_score
FROM product_snapshots ps
JOIN products p ON p.id = ps.product_id_fk
JOIN categories c ON c.id = ps.category_id
JOIN platforms pl ON pl.id = p.platform_id
WHERE ps.rank_current <= 30
  AND ps.scrape_timestamp = (
      SELECT MAX(ps3.scrape_timestamp) FROM product_snapshots ps3
      WHERE ps3.product_id_fk = ps.product_id_fk AND ps3.category_id = ps.category_id
  )
  AND ps.style_tag IS NOT NULL
GROUP BY c.category_l2, pl.name, ps.style_tag, ps.price_tier;


-- Seed platforms
INSERT INTO platforms (name, priority, scrape_cadence_hours, base_url, is_active)
VALUES
    ('wayfair_uk', 1, 24, 'https://www.wayfair.co.uk', TRUE),
    ('amazon_uk', 2, 24, 'https://www.amazon.co.uk', TRUE),
    ('dunelm',    3, 48, 'https://www.dunelm.com', TRUE),
    ('argos',     4, 48, 'https://www.argos.co.uk', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Seed categories for wayfair_uk
INSERT INTO categories (platform_id, category_l1, category_l2, url_path, is_active)
SELECT p.id, v.l1, v.l2, v.url_path, TRUE
FROM platforms p,
(VALUES
    ('Living Room',  'Coffee Tables',       '/keyword.php?keyword=coffee+tables&sortby=bestselling'),
    ('Dining Room',  'Dining Chairs',       '/keyword.php?keyword=dining+chairs&sortby=bestselling'),
    ('Home Decor',   'Rugs',                '/keyword.php?keyword=rugs&sortby=bestselling'),
    ('Office',       'Home Office',         '/keyword.php?keyword=home+office+desk&sortby=bestselling'),
    ('Living Room',  'Side Tables',         '/keyword.php?keyword=side+tables&sortby=bestselling'),
    ('Bedroom',      'Bedsheets & Linens',  '/keyword.php?keyword=bed+sheets+linen&sortby=bestselling')
) AS v(l1, l2, url_path)
WHERE p.name = 'wayfair_uk'
ON CONFLICT (platform_id, category_l2) DO NOTHING;

-- Seed categories for amazon_uk
INSERT INTO categories (platform_id, category_l1, category_l2, url_path, is_active)
SELECT p.id, v.l1, v.l2, v.url_path, TRUE
FROM platforms p,
(VALUES
    ('Living Room',  'Coffee Tables',       '/s?k=coffee+tables&s=review-rank'),
    ('Dining Room',  'Dining Chairs',       '/s?k=dining+chairs&s=review-rank'),
    ('Home Decor',   'Rugs',                '/s?k=rugs&s=review-rank'),
    ('Office',       'Home Office',         '/s?k=home+office+desk&s=review-rank'),
    ('Living Room',  'Side Tables',         '/s?k=side+tables&s=review-rank'),
    ('Bedroom',      'Bedsheets & Linens',  '/s?k=bedsheets+linens&s=review-rank')
) AS v(l1, l2, url_path)
WHERE p.name = 'amazon_uk'
ON CONFLICT (platform_id, category_l2) DO NOTHING;

-- Seed categories for dunelm
INSERT INTO categories (platform_id, category_l1, category_l2, url_path, is_active)
SELECT p.id, v.l1, v.l2, v.url_path, TRUE
FROM platforms p,
(VALUES
    ('Living Room',  'Coffee Tables',       '/search?q=coffee+tables&sort=popularity'),
    ('Dining Room',  'Dining Chairs',       '/search?q=dining+chairs&sort=popularity'),
    ('Home Decor',   'Rugs',                '/search?q=rugs&sort=popularity'),
    ('Office',       'Home Office',         '/search?q=home+office+desk&sort=popularity'),
    ('Living Room',  'Side Tables',         '/search?q=side+tables&sort=popularity'),
    ('Bedroom',      'Bedsheets & Linens',  '/search?q=bedsheets+linens&sort=popularity')
) AS v(l1, l2, url_path)
WHERE p.name = 'dunelm'
ON CONFLICT (platform_id, category_l2) DO NOTHING;

-- Seed categories for argos
INSERT INTO categories (platform_id, category_l1, category_l2, url_path, is_active)
SELECT p.id, v.l1, v.l2, v.url_path, TRUE
FROM platforms p,
(VALUES
    ('Living Room',  'Coffee Tables',       '/search/coffee-tables/opt/sort:price'),
    ('Dining Room',  'Dining Chairs',       '/search/dining-chairs/opt/sort:price'),
    ('Home Decor',   'Rugs',                '/search/rugs/opt/sort:price'),
    ('Office',       'Home Office',         '/search/home-office-desk/opt/sort:price'),
    ('Living Room',  'Side Tables',         '/search/side-tables/opt/sort:price'),
    ('Bedroom',      'Bedsheets & Linens',  '/search/bedsheets-linens/opt/sort:price')
) AS v(l1, l2, url_path)
WHERE p.name = 'argos'
ON CONFLICT (platform_id, category_l2) DO NOTHING;

-- Seed fableroom platform
INSERT INTO platforms (name, priority, scrape_cadence_hours, base_url, is_active)
VALUES ('fableroom', 5, 48, 'https://fableroom.com', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Seed categories for fableroom
INSERT INTO categories (platform_id, category_l1, category_l2, url_path, is_active)
SELECT p.id, v.l1, v.l2, v.url_path, TRUE
FROM platforms p,
(VALUES
    ('Furniture',  'Coffee Tables',       '/collections/coffee-tables'),
    ('Furniture',  'Dining Chairs',       '/collections/dining-chairs'),
    ('Home Decor', 'Rugs',                '/collections/all-hand-woven-rugs-collection'),
    ('Furniture',  'Side Tables',         '/collections/bedside-tables'),
    ('Bedroom',    'Bedsheets & Linens',  '/collections/bedding'),
    ('Furniture',  'Seating',             '/collections/accent-chairs')
) AS v(l1, l2, url_path)
WHERE p.name = 'fableroom'
ON CONFLICT (platform_id, category_l2) DO NOTHING;

-- Enable pg_trgm for fuzzy product matching
CREATE EXTENSION IF NOT EXISTS pg_trgm;
