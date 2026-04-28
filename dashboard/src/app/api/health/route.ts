import { NextResponse } from 'next/server';
import { checkConnection, getLastScrapeTime, getProductCount } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [dbConnected, lastScrape, productCount] = await Promise.all([
      checkConnection(),
      getLastScrapeTime(),
      getProductCount(),
    ]);

    return NextResponse.json({
      status: 'ok',
      dbConnected,
      lastScrape,
      productCount,
    });
  } catch (error) {
    console.error('Health check error:', error);
    return NextResponse.json(
      {
        status: 'error',
        dbConnected: false,
        lastScrape: null,
        productCount: 0,
      },
      { status: 500 }
    );
  }
}
