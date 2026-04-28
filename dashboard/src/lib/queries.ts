import { query, checkConnection } from './db';
import type {
  FilterParams,
  RankDelta,
  WhiteSpaceCell,
  Product,
  ProductSnapshot,
  ProductHistoryPoint,
  OOSEvent,
  DecliningProduct,
  PlatformOption,
  CategoryOption,
  SortField,
  FableroomProduct,
  PivotRow,
  SellerData,
  CategoryPriceComparison,
  ProductMatch,
} from './types';

// pg returns NUMERIC/FLOAT columns as strings — coerce them to numbers
// eslint-disable-next-line
function coerceRow(row: any, fields: string[]): any {
  const result = { ...row };
  for (const field of fields) {
    if (field in result && result[field] !== null && result[field] !== undefined) {
      result[field] = Number(result[field]);
    }
  }
  return result;
}

const NUMERIC_FIELDS = [
  'price_current', 'price_rrp', 'review_rating', 'review_velocity_30d',
  'rank_30d_avg', 'rank_delta_7d', 'duration_hours', 'style_confidence',
];

function buildWhereClause(
  filters: FilterParams,
  paramOffset: number = 0
): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = paramOffset + 1;

  if (filters.platform) {
    conditions.push(`platform_name = $${idx}`);
    params.push(filters.platform);
    idx++;
  }
  if (filters.categoryL2) {
    conditions.push(`category_l2 = $${idx}`);
    params.push(filters.categoryL2);
    idx++;
  }
  if (filters.priceTier) {
    conditions.push(`price_tier = $${idx}`);
    params.push(filters.priceTier);
    idx++;
  }
  if (filters.styleTag) {
    conditions.push(`style_tag = $${idx}`);
    params.push(filters.styleTag);
    idx++;
  }
  if (filters.excludeSponsored) {
    conditions.push('sponsored_flag = false');
  }

  const clause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

function getSortExpression(sortBy: SortField): string {
  switch (sortBy) {
    case 'rank_velocity':
      return 'COALESCE(rv.review_velocity_30d, 0) DESC, COALESCE(rd.rank_delta_7d, 0) DESC';
    case 'rank':
      return 'COALESCE(rd.rank_current, 999999) ASC';
    case 'reviews':
      return 'COALESCE(rd.review_count, 0) DESC';
    case 'price':
      return 'COALESCE(rd.price_current, 0) DESC';
    default:
      return 'COALESCE(rv.review_velocity_30d, 0) DESC, COALESCE(rd.rank_delta_7d, 0) DESC';
  }
}

export async function getLeaderboard(
  filters: FilterParams,
  sortBy: SortField = 'rank_velocity',
  limit: number = 20
): Promise<RankDelta[]> {
  const { clause, params } = buildWhereClause(filters);
  const sortExpr = getSortExpression(sortBy);

  const sql = `
    SELECT
      rd.product_id_fk,
      rd.category_id,
      rd.rank_current,
      rd.rank_7d_ago,
      rd.rank_delta_7d,
      rd.price_current,
      rd.price_tier,
      rd.review_count,
      rd.review_rating,
      rd.delivery_days_min,
      rd.delivery_badge,
      rd.style_tag,
      rd.sponsored_flag,
      rd.oos_flag,
      rd.image_count,
      rd.scrape_timestamp,
      rd.product_id,
      rd.name,
      rd.brand_name,
      rd.product_url,
      rd.image_url_primary,
      rd.category_l1,
      rd.category_l2,
      rd.platform_name,
      COALESCE(rv.review_velocity_30d, 0) AS review_velocity_30d
    FROM mv_rank_delta rd
    LEFT JOIN mv_review_velocity rv ON rd.product_id_fk = rv.product_id_fk AND rd.category_id = rv.category_id
    ${clause}
    ORDER BY ${sortExpr}
    LIMIT $${params.length + 1}
  `;

  const result = await query<RankDelta>(sql, [...params, limit]);
  return result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));
}

export async function getWhiteSpaceMatrix(
  filters: FilterParams
): Promise<WhiteSpaceCell[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (filters.platform) {
    conditions.push(`platform_name = $${idx}`);
    params.push(filters.platform);
    idx++;
  }
  if (filters.categoryL2) {
    conditions.push(`category_l2 = $${idx}`);
    params.push(filters.categoryL2);
    idx++;
  }

  const clause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT
      style_tag,
      price_tier,
      product_count,
      white_space_score
    FROM mv_white_space
    ${clause}
    ORDER BY style_tag, price_tier
  `;

  const result = await query<WhiteSpaceCell>(sql, params);
  return result.rows.map(row => coerceRow(row, ['product_count']));
}

export async function getProductDetail(
  productId: number
): Promise<{
  product: Product;
  latestSnapshot: ProductSnapshot | null;
  reviewVelocity: number | null;
  rank30dAvg: number | null;
} | null> {
  const productResult = await query<Product>(
    `SELECT
      p.id AS product_id, p.platform_id,
      p.name, p.brand_name, p.product_url,
      p.image_url_primary, p.product_id AS product_id_external, p.first_seen_at AS created_at
    FROM products p
    WHERE p.id = $1`,
    [productId]
  );

  if (productResult.rows.length === 0) {
    return null;
  }

  const product = productResult.rows[0];

  const snapshotResult = await query<ProductSnapshot>(
    `SELECT *
    FROM product_snapshots
    WHERE product_id_fk = $1
    ORDER BY scrape_timestamp DESC
    LIMIT 1`,
    [productId]
  );

  const rvResult = await query<{ review_velocity_30d: number }>(
    `SELECT review_velocity_30d
    FROM mv_review_velocity
    WHERE product_id_fk = $1
    LIMIT 1`,
    [productId]
  );

  const avgResult = await query<{ rank_30d_avg: number }>(
    `SELECT rank_30d_avg
    FROM mv_rank_30d_avg
    WHERE product_id_fk = $1
    LIMIT 1`,
    [productId]
  );

  const rawSnapshot = snapshotResult.rows[0] || null;
  const snapshot = rawSnapshot ? coerceRow(rawSnapshot, NUMERIC_FIELDS) : null;
  const rawRv = rvResult.rows[0]?.review_velocity_30d;
  const rawAvg = avgResult.rows[0]?.rank_30d_avg;

  return {
    product,
    latestSnapshot: snapshot,
    reviewVelocity: rawRv !== null && rawRv !== undefined ? Number(rawRv) : null,
    rank30dAvg: rawAvg !== null && rawAvg !== undefined ? Number(rawAvg) : null,
  };
}

export async function getProductHistory(
  productId: number,
  days: number = 90
): Promise<ProductHistoryPoint[]> {
  const sql = `
    SELECT
      scrape_timestamp,
      rank_current AS rank,
      price_current,
      price_rrp,
      review_count,
      review_rating
    FROM product_snapshots
    WHERE product_id_fk = $1
      AND scrape_timestamp >= NOW() - make_interval(days => $2)
    ORDER BY scrape_timestamp ASC
  `;

  const result = await query<ProductHistoryPoint>(sql, [productId, days]);
  return result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));
}

export async function getVariantSiblings(
  productId: number
): Promise<RankDelta[]> {
  const sql = `
    SELECT
      rd.product_id_fk, rd.category_id, rd.rank_current, rd.rank_7d_ago,
      rd.rank_delta_7d, rd.price_current, rd.price_tier, rd.review_count,
      rd.review_rating, rd.delivery_days_min, rd.delivery_badge, rd.style_tag,
      rd.sponsored_flag, rd.oos_flag, rd.image_count, rd.scrape_timestamp,
      rd.product_id, rd.name, rd.brand_name, rd.product_url,
      rd.image_url_primary, rd.category_l1, rd.category_l2, rd.platform_name,
      0 AS review_velocity_30d
    FROM mv_rank_delta rd
    WHERE rd.category_id = (
      SELECT ps.category_id FROM product_snapshots ps WHERE ps.product_id_fk = $1 ORDER BY ps.scrape_timestamp DESC LIMIT 1
    )
    AND rd.brand_name = (
      SELECT brand_name FROM products WHERE id = $1
    )
    AND rd.product_id_fk != $1
    ORDER BY rd.rank_current ASC NULLS LAST
    LIMIT 10
  `;

  const result = await query<RankDelta>(sql, [productId]);
  return result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));
}


export async function getOOSAlerts(days: number = 7): Promise<OOSEvent[]> {
  const sql = `
    SELECT
      oe.id AS oos_event_id,
      oe.product_id_fk,
      oe.first_detected_at AS detected_at,
      oe.resolved_at,
      EXTRACT(EPOCH FROM (COALESCE(oe.resolved_at, NOW()) - oe.first_detected_at)) / 3600 AS duration_hours,
      oe.consecutive_scrapes,
      p.name AS product_name,
      p.brand_name,
      pl.name AS platform_name,
      c.category_l2,
      ps.price_current,
      ps.rank_current
    FROM oos_events oe
    JOIN products p ON oe.product_id_fk = p.id
    JOIN platforms pl ON p.platform_id = pl.id
    LEFT JOIN LATERAL (
      SELECT ps2.price_current, ps2.rank_current, ps2.category_id
      FROM product_snapshots ps2
      WHERE ps2.product_id_fk = oe.product_id_fk
      ORDER BY ps2.scrape_timestamp DESC
      LIMIT 1
    ) ps ON true
    LEFT JOIN categories c ON ps.category_id = c.id
    WHERE oe.first_detected_at >= NOW() - make_interval(days => $1)
    ORDER BY oe.first_detected_at DESC
  `;

  const result = await query<OOSEvent>(sql, [days]);
  return result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));
}

export async function getDecliningProducts(
  filters: FilterParams
): Promise<DecliningProduct[]> {
  const conditions: string[] = [
    '(ra.rank_30d_avg > rd.rank_current OR rv.review_velocity_30d < 0)',
  ];
  const params: unknown[] = [];
  let idx = 1;

  if (filters.platform) {
    conditions.push(`rd.platform_name = $${idx}`);
    params.push(filters.platform);
    idx++;
  }
  if (filters.categoryL2) {
    conditions.push(`rd.category_l2 = $${idx}`);
    params.push(filters.categoryL2);
    idx++;
  }
  if (filters.priceTier) {
    conditions.push(`rd.price_tier = $${idx}`);
    params.push(filters.priceTier);
    idx++;
  }

  const clause = `WHERE ${conditions.join(' AND ')}`;

  const sql = `
    SELECT
      rd.product_id_fk AS product_id,
      rd.name,
      rd.brand_name,
      rd.platform_name,
      rd.category_l2,
      rd.rank_current,
      ra.rank_30d_avg,
      rd.rank_delta_7d,
      rv.review_velocity_30d,
      rd.price_current,
      rd.price_tier,
      rd.image_url_primary
    FROM mv_rank_delta rd
    LEFT JOIN mv_rank_30d_avg ra ON rd.product_id_fk = ra.product_id_fk AND rd.category_id = ra.category_id
    LEFT JOIN mv_review_velocity rv ON rd.product_id_fk = rv.product_id_fk AND rd.category_id = rv.category_id
    ${clause}
    ORDER BY
      COALESCE(rv.review_velocity_30d, 0) ASC,
      COALESCE(rd.rank_delta_7d, 0) ASC
    LIMIT 50
  `;

  const result = await query<DecliningProduct>(sql, params);
  return result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));
}

export async function getPlatforms(): Promise<PlatformOption[]> {
  const result = await query<PlatformOption>(
    `SELECT id AS platform_id, name, name AS display_name FROM platforms WHERE is_active = TRUE ORDER BY name`
  );
  return result.rows;
}

export async function getCategories(
  platformId?: number
): Promise<CategoryOption[]> {
  const params: unknown[] = [];
  let clause = '';

  if (platformId) {
    clause = `WHERE c.platform_id = $1`;
    params.push(platformId);
  } else {
    clause = `JOIN platforms pl ON c.platform_id = pl.id
    WHERE pl.name NOT IN ('dunelm', 'argos')`;
  }

  const result = await query<CategoryOption>(
    `SELECT MIN(c.id) AS category_id, c.category_l1, c.category_l2
    FROM categories c
    ${clause}
    GROUP BY c.category_l1, c.category_l2
    ORDER BY c.category_l1, c.category_l2`,
    params
  );
  return result.rows;
}

export async function getLastScrapeTime(): Promise<string | null> {
  const result = await query<{ max: string }>(
    `SELECT MAX(started_at) as max FROM scrape_runs WHERE status = 'success'`
  );
  return result.rows[0]?.max ?? null;
}

export async function getProductCount(): Promise<number> {
  const result = await query<{ count: string }>('SELECT COUNT(*) as count FROM products');
  return parseInt(result.rows[0]?.count ?? '0', 10);
}

export async function getWhiteSpaceDrilldown(
  styleTag: string,
  priceTier: string,
  filters: FilterParams
): Promise<RankDelta[]> {
  const conditions: string[] = [
    `rd.style_tag = $1`,
    `rd.price_tier = $2`,
  ];
  const params: unknown[] = [styleTag, priceTier];
  let idx = 3;

  if (filters.platform) {
    conditions.push(`rd.platform_name = $${idx}`);
    params.push(filters.platform);
    idx++;
  }
  if (filters.categoryL2) {
    conditions.push(`rd.category_l2 = $${idx}`);
    params.push(filters.categoryL2);
    idx++;
  }

  const clause = `WHERE ${conditions.join(' AND ')}`;

  const sql = `
    SELECT
      rd.product_id_fk, rd.category_id, rd.rank_current, rd.rank_7d_ago,
      rd.rank_delta_7d, rd.price_current, rd.price_tier, rd.review_count,
      rd.review_rating, rd.delivery_days_min, rd.delivery_badge, rd.style_tag,
      rd.sponsored_flag, rd.oos_flag, rd.image_count, rd.scrape_timestamp,
      rd.product_id, rd.name, rd.brand_name, rd.product_url,
      rd.image_url_primary, rd.category_l1, rd.category_l2, rd.platform_name,
      COALESCE(rv.review_velocity_30d, 0) AS review_velocity_30d
    FROM mv_rank_delta rd
    LEFT JOIN mv_review_velocity rv ON rd.product_id_fk = rv.product_id_fk
    ${clause}
    ORDER BY rd.rank_current ASC NULLS LAST
    LIMIT 50
  `;

  const result = await query<RankDelta>(sql, params);
  return result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));
}

export async function getFableroomProducts(
  delivery?: string,
  category?: string
): Promise<{ products: FableroomProduct[]; categories: string[] }> {
  const conditions: string[] = ["pl.name = 'fableroom'"];
  const params: unknown[] = [];
  let idx = 1;

  if (delivery && delivery !== 'all') {
    conditions.push(`ps.delivery_badge = $${idx}`);
    params.push(delivery);
    idx++;
  }

  if (category) {
    conditions.push(`c.category_l2 = $${idx}`);
    params.push(category);
    idx++;
  }

  const clause = `WHERE ${conditions.join(' AND ')}`;

  const sql = `
    SELECT p.id AS product_id_fk, p.name, p.brand_name, p.product_url, p.image_url_primary,
           ps.price_current, ps.price_tier, ps.delivery_badge, ps.image_count,
           c.category_l2
    FROM product_snapshots ps
    JOIN products p ON ps.product_id_fk = p.id
    JOIN platforms pl ON p.platform_id = pl.id
    JOIN categories c ON ps.category_id = c.id
    ${clause}
      AND ps.scrape_timestamp = (
        SELECT MAX(ps2.scrape_timestamp) FROM product_snapshots ps2
        WHERE ps2.product_id_fk = ps.product_id_fk AND ps2.category_id = ps.category_id
      )
    ORDER BY c.category_l2, ps.price_current
  `;

  const result = await query<FableroomProduct>(sql, params);
  const products = result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));

  const catResult = await query<{ category_l2: string }>(
    `SELECT DISTINCT c.category_l2
     FROM product_snapshots ps
     JOIN products p ON ps.product_id_fk = p.id
     JOIN platforms pl ON p.platform_id = pl.id
     JOIN categories c ON ps.category_id = c.id
     WHERE pl.name = 'fableroom'
     ORDER BY c.category_l2`
  );
  const categories = catResult.rows.map(r => r.category_l2);

  return { products, categories };
}

export async function getPivotData(): Promise<PivotRow[]> {
  const sql = `
    SELECT p.name, p.brand_name, pl.name AS platform_name, c.category_l1, c.category_l2,
           ps.price_current, ps.price_tier, ps.review_count, ps.review_rating,
           ps.image_count, ps.style_tag, ps.delivery_badge, ps.rank_current,
           ps.sponsored_flag, ps.oos_flag
    FROM product_snapshots ps
    JOIN products p ON ps.product_id_fk = p.id
    JOIN platforms pl ON p.platform_id = pl.id
    JOIN categories c ON ps.category_id = c.id
    WHERE ps.scrape_timestamp = (
      SELECT MAX(ps2.scrape_timestamp) FROM product_snapshots ps2
      WHERE ps2.product_id_fk = ps.product_id_fk AND ps2.category_id = ps.category_id
    )
  `;

  const result = await query<PivotRow>(sql);
  return result.rows.map(row => coerceRow(row, NUMERIC_FIELDS));
}

const SELLER_NUMERIC_FIELDS = [
  'avg_price', 'min_price', 'max_price', 'avg_rating', 'total_reviews', 'avg_images',
];

export async function getSellers(): Promise<SellerData[]> {
  const sql = `
    SELECT
      p.brand_name,
      pl.name as platform_name,
      COUNT(*) as product_count,
      ROUND(AVG(ps.price_current)::numeric, 2) as avg_price,
      ROUND(MIN(ps.price_current)::numeric, 2) as min_price,
      ROUND(MAX(ps.price_current)::numeric, 2) as max_price,
      ROUND(AVG(ps.review_rating)::numeric, 2) as avg_rating,
      SUM(ps.review_count) as total_reviews,
      ROUND(AVG(ps.image_count)::numeric, 1) as avg_images
    FROM products p
    JOIN platforms pl ON p.platform_id = pl.id
    JOIN product_snapshots ps ON ps.product_id_fk = p.id
    WHERE p.brand_name != '' AND p.brand_name IS NOT NULL
    AND ps.scrape_timestamp = (
      SELECT MAX(ps2.scrape_timestamp) FROM product_snapshots ps2
      WHERE ps2.product_id_fk = ps.product_id_fk
    )
    GROUP BY p.brand_name, pl.name
    ORDER BY COUNT(*) DESC
  `;

  const result = await query<SellerData>(sql);
  return result.rows.map(row => coerceRow(row, SELLER_NUMERIC_FIELDS));
}

const PRICE_COMPARISON_NUMERIC_FIELDS = [
  'avg_price', 'min_price', 'max_price',
];

export async function getCategoryPriceComparison(): Promise<CategoryPriceComparison[]> {
  const sql = `
    SELECT
      c.category_l2,
      pl.name as platform_name,
      COUNT(*) as product_count,
      ROUND(AVG(ps.price_current)::numeric, 2) as avg_price,
      ROUND(MIN(ps.price_current)::numeric, 2) as min_price,
      ROUND(MAX(ps.price_current)::numeric, 2) as max_price
    FROM product_snapshots ps
    JOIN products p ON ps.product_id_fk = p.id
    JOIN platforms pl ON p.platform_id = pl.id
    JOIN categories c ON ps.category_id = c.id
    WHERE ps.scrape_timestamp = (
      SELECT MAX(ps2.scrape_timestamp) FROM product_snapshots ps2
      WHERE ps2.product_id_fk = ps.product_id_fk AND ps2.category_id = ps.category_id
    )
    GROUP BY c.category_l2, pl.name
    ORDER BY c.category_l2, pl.name
  `;

  const result = await query<CategoryPriceComparison>(sql);
  return result.rows.map(row => coerceRow(row, PRICE_COMPARISON_NUMERIC_FIELDS));
}

const MATCH_NUMERIC_FIELDS = [
  'price_a', 'price_b', 'rating_a', 'rating_b',
  'reviews_a', 'reviews_b', 'images_a', 'images_b', 'match_score',
];

export async function getProductMatches(
  category?: string
): Promise<{ matches: ProductMatch[]; categories: string[] }> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (category) {
    conditions.push(`c1.category_l2 = $${idx}`);
    params.push(category);
    idx++;
  }

  const extraWhere = conditions.length > 0
    ? `AND ${conditions.join(' AND ')}`
    : '';

  const sql = `
    SELECT
      p1.id as product_a_id,
      p1.name as product_a_name,
      p1.brand_name as product_a_brand,
      p1.image_url_primary as product_a_image,
      p1.product_url as product_a_url,
      pl1.name as platform_a,
      ps1.price_current as price_a,
      ps1.review_rating as rating_a,
      ps1.review_count as reviews_a,
      ps1.image_count as images_a,
      p2.id as product_b_id,
      p2.name as product_b_name,
      p2.brand_name as product_b_brand,
      p2.image_url_primary as product_b_image,
      p2.product_url as product_b_url,
      pl2.name as platform_b,
      ps2.price_current as price_b,
      ps2.review_rating as rating_b,
      ps2.review_count as reviews_b,
      ps2.image_count as images_b,
      similarity(LOWER(p1.name), LOWER(p2.name)) as match_score,
      c1.category_l2 as category
    FROM products p1
    JOIN platforms pl1 ON p1.platform_id = pl1.id
    JOIN product_snapshots ps1 ON ps1.product_id_fk = p1.id
    JOIN categories c1 ON ps1.category_id = c1.id
    JOIN categories c2 ON c1.category_l2 = c2.category_l2 AND c2.platform_id != c1.platform_id
    JOIN products p2 ON p2.platform_id = c2.platform_id
    JOIN platforms pl2 ON p2.platform_id = pl2.id
    JOIN product_snapshots ps2 ON ps2.product_id_fk = p2.id AND ps2.category_id = c2.id
    WHERE pl1.id < pl2.id
    AND similarity(LOWER(p1.name), LOWER(p2.name)) > 0.35
    AND ps1.scrape_timestamp = (SELECT MAX(s.scrape_timestamp) FROM product_snapshots s WHERE s.product_id_fk = p1.id)
    AND ps2.scrape_timestamp = (SELECT MAX(s.scrape_timestamp) FROM product_snapshots s WHERE s.product_id_fk = p2.id)
    ${extraWhere}
    ORDER BY similarity(LOWER(p1.name), LOWER(p2.name)) DESC
    LIMIT 50
  `;

  const result = await query<ProductMatch>(sql, params);
  const matches = result.rows.map(row => coerceRow(row, MATCH_NUMERIC_FIELDS));

  const catResult = await query<{ category_l2: string }>(
    `SELECT DISTINCT c1.category_l2
     FROM products p1
     JOIN product_snapshots ps1 ON ps1.product_id_fk = p1.id
     JOIN categories c1 ON ps1.category_id = c1.id
     ORDER BY c1.category_l2`
  );
  const categories = catResult.rows.map(r => r.category_l2);

  return { matches, categories };
}

export { checkConnection };
