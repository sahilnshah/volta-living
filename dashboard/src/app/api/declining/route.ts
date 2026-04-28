import { NextRequest, NextResponse } from 'next/server';
import { getDecliningProducts } from '@/lib/queries';
import type { FilterParams, Platform, PriceTier } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const platform = params.get('platform') as Platform | null;
    const categoryL2 = params.get('category_l2');
    const priceTier = params.get('price_tier') as PriceTier | null;

    const filters: FilterParams = {
      ...(platform && { platform }),
      ...(categoryL2 && { categoryL2 }),
      ...(priceTier && { priceTier }),
    };

    const data = await getDecliningProducts(filters);

    return NextResponse.json({
      data,
      total: data.length,
      filters,
    });
  } catch (error) {
    console.error('Declining products API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch declining products' },
      { status: 500 }
    );
  }
}
