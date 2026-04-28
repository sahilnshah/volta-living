'use client';

import { useState, useCallback, useRef } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { Sun, Moon, RefreshCw } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import type { HealthResponse } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function Header() {
  const { data, mutate } = useSWR<HealthResponse>('/api/health', fetcher, {
    refreshInterval: 30000,
  });
  const { theme, toggle } = useTheme();
  const { mutate: globalMutate } = useSWRConfig();
  const [syncing, setSyncing] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleSync = useCallback(async () => {
    if (syncing) return;

    setSyncing(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });

      if (res.status === 409) {
        // Already syncing — start polling
      } else if (!res.ok) {
        setSyncing(false);
        return;
      }

      // Poll for completion
      pollRef.current = setInterval(async () => {
        try {
          const statusRes = await fetch('/api/sync');
          const statusData = await statusRes.json();

          if (!statusData.syncing) {
            if (pollRef.current) {
              clearInterval(pollRef.current);
              pollRef.current = null;
            }
            setSyncing(false);
            // Refresh health data and any open pages
            mutate();
            globalMutate(() => true, undefined, { revalidate: true });
          }
        } catch {
          // Keep polling on transient errors
        }
      }, 5000);
    } catch {
      setSyncing(false);
    }
  }, [syncing, mutate, globalMutate]);

  const formatTime = (iso: string | null | undefined): string => {
    if (!iso) return '\u2014';
    try {
      return new Date(iso).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '\u2014';
    }
  };

  return (
    <header
      className="h-[52px] flex-shrink-0 flex items-center justify-end px-8 gap-5"
      style={{
        background: 'var(--bg-cream)',
        borderBottom: '1px solid var(--border-faint)',
      }}
    >
      <span className="text-[11px] tracking-wide" style={{ color: 'var(--text-tertiary)' }}>
        Last sync {formatTime(data?.lastScrape)}
      </span>
      <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
        {data?.productCount?.toLocaleString() ?? '\u2026'} products
      </span>
      <span
        className="w-[7px] h-[7px] rounded-full"
        style={{ background: data?.dbConnected ? 'var(--success)' : 'var(--danger)' }}
        title={data?.dbConnected ? 'Connected' : 'Disconnected'}
      />

      {/* Sync Now button */}
      <button
        onClick={handleSync}
        disabled={syncing}
        className="flex items-center gap-1.5 transition-all duration-150"
        style={{
          padding: '5px 12px',
          borderRadius: '100px',
          fontSize: '11px',
          fontWeight: 500,
          background: syncing ? 'var(--bg-warm)' : 'var(--bg-white)',
          color: syncing ? 'var(--text-tertiary)' : 'var(--text-secondary)',
          border: '1px solid var(--border-soft)',
          cursor: syncing ? 'not-allowed' : 'pointer',
          opacity: syncing ? 0.7 : 1,
        }}
        title={syncing ? 'Sync in progress...' : 'Trigger data sync'}
        aria-label={syncing ? 'Sync in progress' : 'Sync now'}
      >
        <RefreshCw
          size={12}
          className={syncing ? 'animate-spin' : ''}
        />
        <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
      </button>

      <button
        onClick={toggle}
        className="flex items-center justify-center w-8 h-8 rounded-full transition-colors duration-150"
        style={{
          background: 'var(--bg-warm)',
          color: 'var(--text-secondary)',
          border: '1px solid var(--border-soft)',
        }}
        title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
      >
        {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
      </button>
    </header>
  );
}
