import { NextRequest, NextResponse } from 'next/server';
import { getFableroomProducts } from '@/lib/queries';

export const dynamic = 'force-dynamic';

const VALID_DELIVERY = ['Ready to Ship', 'Pre-Order', 'Standard', 'all'];

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const delivery = params.get('delivery') || 'Ready to Ship';
    const category = params.get('category') || undefined;

    if (!VALID_DELIVERY.includes(delivery)) {
      return NextResponse.json(
        { error: `Invalid delivery filter. Must be one of: ${VALID_DELIVERY.join(', ')}` },
        { status: 400 }
      );
    }

    const { products, categories } = await getFableroomProducts(delivery, category);

    return NextResponse.json({
      data: products,
      total: products.length,
      categories,
    });
  } catch (error) {
    console.error('Fableroom API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch Fableroom product data' },
      { status: 500 }
    );
  }
}
