'use client';

import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  color?: 'brand' | 'emerald' | 'amber' | 'rose' | 'blue' | 'cyan';
}

const colorMap = {
  brand: {
    icon: 'text-brand-light',
    bg: 'bg-brand/10',
    border: 'border-brand/20',
  },
  emerald: {
    icon: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
  },
  amber: {
    icon: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
  },
  rose: {
    icon: 'text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/20',
  },
  blue: {
    icon: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
  },
  cyan: {
    icon: 'text-brand-cyan',
    bg: 'bg-brand-cyan/10',
    border: 'border-brand-cyan/20',
  },
};

export function StatCard({ label, value, icon: Icon, trend, color = 'brand' }: StatCardProps) {
  const colors = colorMap[color];

  return (
    <div className="glass-card p-5">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="stat-label">{label}</p>
          <p className="stat-value text-slate-100">{value}</p>
          {trend && (
            <p className="text-xs text-slate-500">{trend}</p>
          )}
        </div>
        <div className={cn('flex items-center justify-center w-10 h-10 rounded-lg border', colors.bg, colors.border)}>
          <Icon className={cn('w-5 h-5', colors.icon)} />
        </div>
      </div>
    </div>
  );
}
