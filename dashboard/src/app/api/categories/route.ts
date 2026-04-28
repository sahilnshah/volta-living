import { NextRequest, NextResponse } from 'next/server';
import { getCategories } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const platformId = request.nextUrl.searchParams.get('platform_id');
    const data = await getCategories(platformId ? parseInt(platformId, 10) : undefined);
    return NextResponse.json(data);
  } catch (error) {
    console.error('Categories API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch categories' },
      { status: 500 }
    );
  }
}
