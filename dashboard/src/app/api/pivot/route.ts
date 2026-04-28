import { NextResponse } from 'next/server';
import { getPivotData } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await getPivotData();

    return NextResponse.json({
      data,
      total: data.length,
    });
  } catch (error) {
    console.error('Pivot API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pivot data' },
      { status: 500 }
    );
  }
}
