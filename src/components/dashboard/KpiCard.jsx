import React from 'react';
import { ArrowUpRight, ArrowDownLeft, TrendingUp, TrendingDown } from 'lucide-react';

/**
 * Generic KPI Card component used on the dashboard.
 * It supports an icon, a label, a value, and an optional trend indicator.
 * All styling follows the existing design system (emerald/rose/blue palettes).
 */
export default function KpiCard({
  icon,
  label,
  value,
  trend,
  trendDirection, // 'up' | 'down' | null
  className = '',
}) {
  const TrendIcon = {
    up: TrendingUp,
    down: TrendingDown,
  }[trendDirection];

  const trendColor = trendDirection === 'up' ? 'text-emerald-600' : 'text-rose-600';

  return (
    <div
      className={`bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center gap-4 ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
        {icon}
      </div>
      <div className="flex-1">
        <p className="text-xs font-bold text-slate-500 mb-1">{label}</p>
        <h3 className="text-2xl font-black tabular-nums" dir="ltr">
          {value}
        </h3>
        {trend !== undefined && (
          <p className={`mt-2 flex items-center gap-1 text-xs ${trendColor}`}>
            {TrendIcon && <TrendIcon className="h-3 w-3" />} {trend}
          </p>
        )}
      </div>
    </div>
  );
}
