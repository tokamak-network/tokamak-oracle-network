'use client';

import { cn } from '@/lib/utils';

const statusStyles: Record<number, { dot: string; bg: string; text: string; label: string }> = {
  0: { dot: 'bg-amber-400', bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-400', label: 'Pending' },
  1: { dot: 'bg-blue-400', bg: 'bg-blue-500/10 border-blue-500/20', text: 'text-blue-400', label: 'Submitted' },
  2: { dot: 'bg-rose-400', bg: 'bg-rose-500/10 border-rose-500/20', text: 'text-rose-400', label: 'Disputed' },
  3: { dot: 'bg-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', text: 'text-emerald-400', label: 'Finalized' },
  4: { dot: 'bg-slate-400', bg: 'bg-slate-500/10 border-slate-500/20', text: 'text-slate-400', label: 'Failed' },
};

const disputeStyles: Record<number, { dot: string; bg: string; text: string; label: string }> = {
  0: { dot: 'bg-amber-400', bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-400', label: 'Voting' },
  1: { dot: 'bg-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', text: 'text-emerald-400', label: 'Original Wins' },
  2: { dot: 'bg-rose-400', bg: 'bg-rose-500/10 border-rose-500/20', text: 'text-rose-400', label: 'Challenger Wins' },
  3: { dot: 'bg-slate-400', bg: 'bg-slate-500/10 border-slate-500/20', text: 'text-slate-400', label: 'Expired' },
};

interface StatusBadgeProps {
  status: number;
  type?: 'request' | 'dispute';
  size?: 'sm' | 'md';
  pulse?: boolean;
}

export function StatusBadge({ status, type = 'request', size = 'sm', pulse = false }: StatusBadgeProps) {
  const styles = type === 'dispute' ? disputeStyles[status] : statusStyles[status];
  if (!styles) return null;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 border rounded-full font-medium',
        styles.bg,
        styles.text,
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs',
      )}
    >
      <span
        className={cn(
          'rounded-full',
          styles.dot,
          size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2',
          pulse && 'pulse-dot',
        )}
      />
      {styles.label}
    </span>
  );
}

interface ActiveBadgeProps {
  active: boolean;
}

export function ActiveBadge({ active }: ActiveBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 border rounded-full text-[11px] font-medium',
        active
          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
          : 'bg-slate-500/10 border-slate-500/20 text-slate-500',
      )}
    >
      <span
        className={cn(
          'w-1.5 h-1.5 rounded-full',
          active ? 'bg-emerald-400 pulse-dot' : 'bg-slate-500',
        )}
      />
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}
