import { NextRequest, NextResponse } from 'next/server';
import { getLeaderboard } from '@/lib/queries';
import type { FilterParams, SortField, Platform, PriceTier, StyleTag } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_SORTS: SortField[] = ['rank_velocity', 'rank', 'reviews', 'price'];
const MAX_LIMIT = 100;

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const platform = params.get('platform') as Platform | null;
    const categoryL2 = params.get('category_l2');
    const priceTier = params.get('price_tier') as PriceTier | null;
    const styleTag = params.get('style_tag') as StyleTag | null;
    const excludeSponsored = params.get('exclude_sponsored') === 'true';
    const sortBy = (params.get('sort') as SortField) || 'rank_velocity';
    const limitParam = parseInt(params.get('limit') || '20', 10);

    if (!VALID_SORTS.includes(sortBy)) {
      return NextResponse.json(
        { error: `Invalid sort field. Must be one of: ${VALID_SORTS.join(', ')}` },
        { status: 400 }
      );
    }

    const limit = Math.min(Math.max(1, limitParam), MAX_LIMIT);

    const filters: FilterParams = {
      ...(platform && { platform }),
      ...(categoryL2 && { categoryL2 }),
      ...(priceTier && { priceTier }),
      ...(styleTag && { styleTag }),
      ...(excludeSponsored && { excludeSponsored }),
    };

    const data = await getLeaderboard(filters, sortBy, limit);

    return NextResponse.json({
      data,
      total: data.length,
      filters,
    });
  } catch (error) {
    console.error('Leaderboard API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch leaderboard data' },
      { status: 500 }
    );
  }
}
