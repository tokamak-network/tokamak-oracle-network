'use client';

import { cn } from '@/lib/utils';

interface BattleLiveIndicatorProps {
  status: 'RECRUITING' | 'READY' | 'STARTED' | 'CANCELLED' | string;
  /** On-chain battle status (0=InProgress, 1=Completed, 2=Failed). Overrides offchain status. */
  onchainStatus?: number | null;
  className?: string;
}

export function BattleLiveIndicator({ status, onchainStatus, className }: BattleLiveIndicatorProps) {
  // On-chain status takes priority
  const effectiveStatus = (() => {
    if (onchainStatus === 1) return 'COMPLETED';
    if (onchainStatus === 2) return 'FAILED';
    if (onchainStatus === 0 && status === 'STARTED') return 'STARTED'; // truly live
    return status;
  })();

  const config = {
    RECRUITING: { label: 'Recruiting', color: 'bg-blue-500', text: 'text-blue-400', pulse: true },
    READY: { label: 'Standby', color: 'bg-emerald-500', text: 'text-emerald-400', pulse: true },
    STARTED: { label: 'LIVE', color: 'bg-red-500', text: 'text-red-400', pulse: true },
    COMPLETED: { label: 'Completed', color: 'bg-emerald-500', text: 'text-emerald-400', pulse: false },
    FAILED: { label: 'Failed', color: 'bg-rose-500', text: 'text-rose-400', pulse: false },
    CANCELLED: { label: 'Ended', color: 'bg-slate-500', text: 'text-slate-400', pulse: false },
  }[effectiveStatus] ?? { label: 'Ended', color: 'bg-slate-500', text: 'text-slate-400', pulse: false };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold',
        config.text,
        className,
      )}
    >
      <span className="relative flex h-2 w-2">
        {config.pulse && (
          <span
            className={cn(
              'absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping',
              config.color,
            )}
          />
        )}
        <span className={cn('relative inline-flex rounded-full h-2 w-2', config.color)} />
      </span>
      {config.label}
    </span>
  );
}
