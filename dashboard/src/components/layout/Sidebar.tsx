'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, Grid3x3, AlertTriangle, TrendingDown, ShoppingBag, Table2, LineChart, Users, ArrowLeftRight } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/leaderboard', label: 'Leaderboard', icon: BarChart3 },
  { href: '/analytics', label: 'Analytics', icon: LineChart },
  { href: '/sellers', label: 'Sellers', icon: Users },
  { href: '/compare', label: 'Compare', icon: ArrowLeftRight },
  { href: '/whitespace', label: 'White Space', icon: Grid3x3 },
  { href: '/oos', label: 'OOS Alerts', icon: AlertTriangle },
  { href: '/declining', label: 'Declining', icon: TrendingDown },
  { href: '/fableroom', label: 'Fableroom', icon: ShoppingBag },
  { href: '/pivot', label: 'Pivot Table', icon: Table2 },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="w-[220px] flex-shrink-0 h-screen flex flex-col"
      style={{
        background: 'var(--bg-white)',
        borderRight: '1px solid var(--border-faint)',
      }}
    >
      <div className="px-6 pt-7 pb-6">
        <Link href="/leaderboard" className="block">
          <h1
            className="heading-display text-[22px] tracking-[-0.02em]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Volta Living
          </h1>
          <p className="text-[11px] mt-1 tracking-[0.05em] uppercase" style={{ color: 'var(--text-tertiary)' }}>
            Product Intelligence
          </p>
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150"
              style={{
                color: isActive ? 'var(--text-ink)' : 'var(--text-tertiary)',
                background: isActive ? 'var(--bg-cream)' : 'transparent',
                fontWeight: isActive ? 600 : 400,
              }}
            >
              <Icon size={17} strokeWidth={isActive ? 2 : 1.5} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-6 py-5" style={{ borderTop: '1px solid var(--border-faint)' }}>
        <p className="text-[10px] leading-relaxed" style={{ color: 'var(--text-tertiary)' }}>
          Tracking Wayfair, Amazon &amp; Fableroom across UK furnishings
        </p>
      </div>
    </aside>
  );
}
