'use client';

import { cn } from '@/lib/utils';
import { formatTON } from '@/lib/format';

interface StakingBarProps {
  staked: bigint;
  slashed: bigint;
  minimum?: bigint;
  showLabel?: boolean;
}

export function StakingBar({ staked, slashed, minimum, showLabel = true }: StakingBarProps) {
  const minStake = minimum || 1000n * 10n ** 18n;
  const originalStake = staked + slashed;
  const pct = originalStake > 0n ? Number((staked * 100n) / originalStake) : 100;
  const slashedPct = originalStake > 0n ? Number((slashed * 100n) / originalStake) : 0;
  const belowMin = staked < minStake;

  return (
    <div className="space-y-1.5">
      {showLabel && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">
            <span className={cn('font-medium tabular-nums', belowMin ? 'text-rose-400' : 'text-slate-200')}>
              {formatTON(staked)}
            </span>{' '}
            TOKAMAK
          </span>
          {slashed > 0n && (
            <span className="text-rose-400/80 tabular-nums">
              -{formatTON(slashed)} slashed
            </span>
          )}
        </div>
      )}

      <div className="relative h-2 rounded-full overflow-hidden bg-slate-800/80">
        {/* Remaining stake */}
        <div
          className={cn(
            'absolute inset-y-0 left-0 rounded-full transition-all duration-500',
            belowMin
              ? 'bg-gradient-to-r from-rose-600 to-rose-500'
              : 'bg-gradient-to-r from-brand to-brand-cyan',
          )}
          style={{ width: `${pct}%` }}
        />
        {/* Slashed portion */}
        {slashedPct > 0 && (
          <div
            className="absolute inset-y-0 rounded-full bg-rose-500/30"
            style={{ left: `${pct}%`, width: `${slashedPct}%` }}
          />
        )}
      </div>

      {showLabel && belowMin && (
        <p className="text-[10px] text-rose-400">
          Below minimum stake ({formatTON(minStake)} TOKAMAK)
        </p>
      )}
    </div>
  );
}
