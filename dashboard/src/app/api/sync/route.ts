import { NextResponse } from 'next/server';
import { exec } from 'child_process';

export const dynamic = 'force-dynamic';

let isSyncing = false;
let lastSyncLog = '';
let syncStartedAt: string | null = null;

export async function POST() {
  if (isSyncing) {
    return NextResponse.json(
      { error: 'Sync already in progress', startedAt: syncStartedAt },
      { status: 409 }
    );
  }

  isSyncing = true;
  lastSyncLog = 'Starting full sync (Wayfair + Amazon + Fableroom)...';
  syncStartedAt = new Date().toISOString();

  const scriptPath = process.env.SYNC_SCRIPT_PATH
    || require('path').resolve(process.cwd(), '..', 'sync.sh');

  exec(
    `bash "${scriptPath}" 2>&1`,
    { timeout: 600000, maxBuffer: 5 * 1024 * 1024 },
    (error, stdout, stderr) => {
      if (error) {
        lastSyncLog = `Error: ${error.message}\nOutput:\n${stdout}\n${stderr}`;
      } else {
        lastSyncLog = stdout || 'Sync completed successfully';
      }
      isSyncing = false;
    }
  );

  return NextResponse.json({
    status: 'started',
    message: 'Full sync started — scraping Wayfair, Amazon, and Fableroom',
  });
}

export async function GET() {
  return NextResponse.json({
    syncing: isSyncing,
    lastLog: lastSyncLog.slice(-2000),
    startedAt: syncStartedAt,
  });
}
