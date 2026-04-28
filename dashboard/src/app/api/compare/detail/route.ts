import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import type { CompareDetailProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

const NUMERIC_FIELDS = [
  'price_current',
  'review_rating',
  'review_count',
  'image_count',
  'rank_current',
];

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

async function fetchProductDetail(productId: number): Promise<CompareDetailProduct | null> {
  const sql = `
    SELECT
      p.id,
      p.name,
      p.brand_name,
      p.product_url,
      p.image_url_primary,
      pl.name AS platform_name,
      c.category_l2,
      ps.price_current,
      ps.price_tier,
      ps.review_rating,
      ps.review_count,
      ps.image_count,
      ps.delivery_badge,
      ps.style_tag,
      ps.rank_current,
      ps.oos_flag,
      ps.sponsored_flag
    FROM products p
    JOIN platforms pl ON p.platform_id = pl.id
    JOIN product_snapshots ps ON ps.product_id_fk = p.id
    JOIN categories c ON ps.category_id = c.id
    WHERE p.id = $1
      AND ps.scrape_timestamp = (
        SELECT MAX(s.scrape_timestamp)
        FROM product_snapshots s
        WHERE s.product_id_fk = p.id
      )
    LIMIT 1
  `;

  const result = await query<CompareDetailProduct>(sql, [productId]);

  if (result.rows.length === 0) {
    return null;
  }

  return coerceRow(result.rows[0], NUMERIC_FIELDS);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const idA = searchParams.get('a');
    const idB = searchParams.get('b');

    if (!idA || !idB) {
      return NextResponse.json(
        { error: 'Both product IDs (a, b) are required' },
        { status: 400 }
      );
    }

    const numA = parseInt(idA, 10);
    const numB = parseInt(idB, 10);

    if (Number.isNaN(numA) || Number.isNaN(numB)) {
      return NextResponse.json(
        { error: 'Invalid product IDs' },
        { status: 400 }
      );
    }

    const [productA, productB] = await Promise.all([
      fetchProductDetail(numA),
      fetchProductDetail(numB),
    ]);

    if (!productA || !productB) {
      return NextResponse.json(
        { error: 'One or both products not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ productA, productB });
  } catch (error) {
    console.error('Compare detail API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product details' },
      { status: 500 }
    );
  }
}
