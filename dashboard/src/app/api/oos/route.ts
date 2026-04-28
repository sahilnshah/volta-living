import { NextRequest, NextResponse } from 'next/server';
import { getOOSAlerts } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const daysParam = request.nextUrl.searchParams.get('days');
    const days = daysParam ? Math.min(Math.max(1, parseInt(daysParam, 10)), 90) : 7;

    const data = await getOOSAlerts(days);

    return NextResponse.json({
      data,
      total: data.length,
    });
  } catch (error) {
    console.error('OOS alerts API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch OOS alerts' },
      { status: 500 }
    );
  }
}
