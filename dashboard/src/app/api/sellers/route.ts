import { NextResponse } from 'next/server';
import { getSellers, getCategoryPriceComparison } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [sellers, priceComparison] = await Promise.all([
      getSellers(),
      getCategoryPriceComparison(),
    ]);

    return NextResponse.json({ sellers, priceComparison });
  } catch (error) {
    console.error('Sellers API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch sellers data' },
      { status: 500 }
    );
  }
}
