import { NextRequest, NextResponse } from 'next/server';
import { getProductDetail, getProductHistory, getVariantSiblings } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const productId = parseInt(params.id, 10);

    if (isNaN(productId) || productId <= 0) {
      return NextResponse.json(
        { error: 'Invalid product ID' },
        { status: 400 }
      );
    }

    const daysParam = request.nextUrl.searchParams.get('days');
    const days = daysParam ? parseInt(daysParam, 10) : 90;
    const includeHistory = request.nextUrl.searchParams.get('history') !== 'false';
    const includeSiblings = request.nextUrl.searchParams.get('siblings') !== 'false';

    const detail = await getProductDetail(productId);

    if (!detail) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    const [history, siblings] = await Promise.all([
      includeHistory ? getProductHistory(productId, days) : Promise.resolve([]),
      includeSiblings ? getVariantSiblings(productId) : Promise.resolve([]),
    ]);

    return NextResponse.json({
      ...detail,
      history,
      siblings,
    });
  } catch (error) {
    console.error('Product detail API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product details' },
      { status: 500 }
    );
  }
}
