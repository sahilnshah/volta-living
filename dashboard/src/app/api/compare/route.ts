import { NextRequest, NextResponse } from 'next/server';
import { getProductMatches } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const category = searchParams.get('category') || undefined;

    const { matches, categories } = await getProductMatches(category);

    return NextResponse.json({ data: matches, categories });
  } catch (error) {
    console.error('Compare API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product comparisons' },
      { status: 500 }
    );
  }
}
