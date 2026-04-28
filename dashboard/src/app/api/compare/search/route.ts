import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

interface ProductSearchRow {
  id: number;
  name: string;
  brand_name: string;
  platform_name: string;
  image_url_primary: string | null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const q = searchParams.get('q')?.trim() ?? '';

    if (q.length < 2) {
      return NextResponse.json({ data: [] });
    }

    const sql = `
      SELECT p.id, p.name, p.brand_name, pl.name AS platform_name, p.image_url_primary
      FROM products p
      JOIN platforms pl ON p.platform_id = pl.id
      WHERE LOWER(p.name) LIKE LOWER($1)
      ORDER BY p.name
      LIMIT 20
    `;

    const result = await query<ProductSearchRow>(sql, [`%${q}%`]);

    return NextResponse.json({ data: result.rows });
  } catch (error) {
    console.error('Compare search API error:', error);
    return NextResponse.json(
      { error: 'Failed to search products' },
      { status: 500 }
    );
  }
}
