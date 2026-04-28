'use client';

import type { OOSEvent } from '@/lib/types';

interface OOSTimelineProps {
  data: OOSEvent[];
}

const MAX_BAR_WIDTH_HOURS = 168; // 7 days

export function OOSTimeline({ data }: OOSTimelineProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-[#86868b] text-sm">
        No OOS events to display
      </div>
    );
  }

  const maxDuration = Math.max(
    ...data.map((d) => d.duration_hours ?? 0),
    1
  );
  const barScale = Math.min(maxDuration, MAX_BAR_WIDTH_HOURS);

  return (
    <div className="space-y-2">
      {data.slice(0, 20).map((event) => {
        const duration = event.duration_hours ?? 0;
        const widthPct = Math.max((duration / barScale) * 100, 2);
        const isResolved = event.resolved_at !== null;

        return (
          <div key={event.oos_event_id} className="flex items-center gap-3">
            <div className="w-48 flex-shrink-0 truncate">
              <p className="text-xs text-[#1d1d1f] truncate">{event.product_name}</p>
              <p className="text-[10px] text-[#86868b]">{event.platform_name}</p>
            </div>
            <div className="flex-1 h-6 bg-[#f5f5f7] rounded-lg relative">
              <div
                className={`h-full rounded-lg transition-all ${
                  isResolved ? 'bg-amber-200' : 'bg-red-200'
                }`}
                style={{ width: `${Math.min(widthPct, 100)}%` }}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#6e6e73]">
                {duration < 1
                  ? `${Math.round(duration * 60)}m`
                  : duration < 24
                    ? `${duration.toFixed(1)}h`
                    : `${(duration / 24).toFixed(1)}d`}
              </span>
            </div>
            <div className="w-16 flex-shrink-0 text-right">
              <span
                className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                  isResolved
                    ? 'bg-green-50 text-green-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {isResolved ? 'Resolved' : 'Active'}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
