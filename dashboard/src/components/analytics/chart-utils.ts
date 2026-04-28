import type { CSSProperties } from 'react';

export const PLATFORM_COLORS = {
  wayfair_uk: '#2563eb',
  amazon_uk: '#f59e0b',
  fableroom: '#16a34a',
} as const;

export const PLATFORM_LABELS: Record<string, string> = {
  wayfair_uk: 'Wayfair',
  amazon_uk: 'Amazon',
  fableroom: 'Fableroom',
};

export const TIER_COLORS = {
  LOW: '#16a34a',
  MID: '#2563eb',
  HIGH: '#d97706',
  PREMIUM: '#dc2626',
} as const;

export function getAxisColor(isDark: boolean): string {
  return isDark ? '#706e68' : '#9c9a95';
}

export function getGridColor(isDark: boolean): string {
  return isDark ? '#242422' : '#f0eee9';
}

export function getTooltipStyle(isDark: boolean): {
  contentStyle: CSSProperties;
  cursor: { fill: string };
} {
  return {
    contentStyle: {
      background: isDark ? '#1a1a19' : '#ffffff',
      border: `1px solid ${isDark ? '#2d2d2b' : '#e8e6e1'}`,
      borderRadius: 12,
      fontSize: 12,
      color: isDark ? '#f0efeb' : '#1a1a1a',
    },
    cursor: {
      fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
    },
  };
}

export function getCardStyle(isDark: boolean): CSSProperties {
  return {
    background: isDark ? '#1a1a19' : 'var(--bg-white)',
    borderRadius: 20,
    boxShadow: isDark
      ? '0 1px 3px rgba(0,0,0,0.2), 0 0 0 1px rgba(255,255,255,0.03)'
      : 'var(--shadow-card)',
    padding: 20,
  };
}

export function getPlatformColor(platform: string): string {
  return PLATFORM_COLORS[platform as keyof typeof PLATFORM_COLORS] ?? '#888888';
}
