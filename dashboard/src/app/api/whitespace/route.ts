import { NextRequest, NextResponse } from 'next/server';
import { getWhiteSpaceMatrix, getWhiteSpaceDrilldown } from '@/lib/queries';
import type { FilterParams, Platform, PriceTier, StyleTag } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const platform = params.get('platform') as Platform | null;
    const categoryL2 = params.get('category_l2');
    const styleTag = params.get('style_tag') as StyleTag | null;
    const priceTier = params.get('price_tier') as PriceTier | null;
    const drilldown = params.get('drilldown') === 'true';

    const filters: FilterParams = {
      ...(platform && { platform }),
      ...(categoryL2 && { categoryL2 }),
    };

    if (drilldown && styleTag && priceTier) {
      const data = await getWhiteSpaceDrilldown(styleTag, priceTier, filters);
      return NextResponse.json({ data });
    }

    const data = await getWhiteSpaceMatrix(filters);

    return NextResponse.json({
      data,
      filters,
    });
  } catch (error) {
    console.error('White space API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch white space data' },
      { status: 500 }
    );
  }
}
