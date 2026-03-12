'use client';

import { Check, X, Loader2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SeriesRound } from '@/lib/battleStorage';

interface BattleSeriesProgressProps {
  rounds: SeriesRound[];
  totalRounds: number;
  /** Active round to highlight (1-indexed) */
  activeRound?: number;
  /** Click handler for round navigation */
  onRoundClick?: (roundNumber: number) => void;
  /** Compact mode for card display */
  compact?: boolean;
  className?: string;
}

export function BattleSeriesProgress({
  rounds,
  totalRounds,
  activeRound,
  onRoundClick,
  compact = false,
  className,
}: BattleSeriesProgressProps) {
  return (
    <div className={cn('flex items-center gap-1', className)}>
      {rounds.map((round, idx) => {
        const isActive = round.roundNumber === activeRound;
        const isCompleted = round.status === 'COMPLETED';
        const isInProgress = round.status === 'RECRUITING' || round.status === 'IN_PROGRESS';
        const isPending = round.status === 'PENDING';

        // Colors based on result
        const won = isCompleted && round.winningSide === true;
        const lost = isCompleted && round.winningSide === false;

        return (
          <div key={round.roundNumber} className="flex items-center">
            {/* Round dot/circle */}
            <button
              onClick={() => onRoundClick?.(round.roundNumber)}
              disabled={!onRoundClick || isPending}
              className={cn(
                'relative flex items-center justify-center rounded-full border-2 transition-all duration-300',
                compact ? 'w-6 h-6' : 'w-10 h-10',
                // Active
                isActive && 'ring-2 ring-brand/50 scale-110',
                // Completed — won (YES/UP side)
                won && 'bg-emerald-500/20 border-emerald-500/60',
                // Completed — lost (NO/DOWN side)
                lost && 'bg-rose-500/20 border-rose-500/60',
                // In progress (current)
                isInProgress && !isActive && 'bg-amber-500/10 border-amber-500/50 animate-pulse',
                isInProgress && isActive && 'bg-amber-500/15 border-amber-500/60',
                // Pending
                isPending && 'bg-slate-900/30 border-slate-700/40',
                // Clickable
                onRoundClick && !isPending && 'cursor-pointer hover:scale-110',
              )}
            >
              {isCompleted && won && (
                <Check className={cn('text-emerald-400', compact ? 'w-3 h-3' : 'w-5 h-5')} />
              )}
              {isCompleted && lost && (
                <X className={cn('text-rose-400', compact ? 'w-3 h-3' : 'w-5 h-5')} />
              )}
              {isInProgress && (
                <Loader2
                  className={cn(
                    'text-amber-400 animate-spin',
                    compact ? 'w-3 h-3' : 'w-5 h-5',
                  )}
                />
              )}
              {isPending && (
                <Circle className={cn('text-slate-600', compact ? 'w-2 h-2' : 'w-3 h-3')} />
              )}

              {/* Round number tooltip on non-compact */}
              {!compact && (
                <span
                  className={cn(
                    'absolute -bottom-5 text-[9px] font-bold',
                    isActive ? 'text-brand' : isCompleted ? 'text-slate-400' : 'text-slate-600',
                  )}
                >
                  R{round.roundNumber}
                </span>
              )}
            </button>

            {/* Connector line */}
            {idx < rounds.length - 1 && (
              <div
                className={cn(
                  'transition-colors duration-300',
                  compact ? 'w-2 h-0.5' : 'w-4 h-0.5',
                  isCompleted ? 'bg-slate-600' : 'bg-slate-800',
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
