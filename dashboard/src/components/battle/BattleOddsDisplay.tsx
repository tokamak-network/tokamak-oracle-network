'use client';

import { useMemo } from 'react';
import { TrendingUp, TrendingDown, Zap, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Odds calculation ───

export interface OddsInfo {
  yesOdds: number; // multiplier for YES/UP side
  noOdds: number;  // multiplier for NO/DOWN side
  yesReturn: number; // net return per unit bet
  noReturn: number;
  yesPercent: number;
  noPercent: number;
  totalPool: number; // total pool in TOKAMAK
  prizePool: number; // after 10% fee
}

const TREASURY_FEE = 0.1; // 10%

export function calculateOdds(
  yesCount: number,
  noCount: number,
  betAmount: number, // in TOKAMAK
): OddsInfo {
  const total = yesCount + noCount;
  if (total === 0) {
    return {
      yesOdds: 0,
      noOdds: 0,
      yesReturn: 0,
      noReturn: 0,
      yesPercent: 50,
      noPercent: 50,
      totalPool: 0,
      prizePool: 0,
    };
  }

  const totalPool = total * betAmount;
  const prizePool = totalPool * (1 - TREASURY_FEE);

  const yesOdds = yesCount > 0 ? prizePool / (yesCount * betAmount) : 0;
  const noOdds = noCount > 0 ? prizePool / (noCount * betAmount) : 0;

  return {
    yesOdds,
    noOdds,
    yesReturn: yesOdds > 0 ? (yesOdds - 1) * betAmount : 0,
    noReturn: noOdds > 0 ? (noOdds - 1) * betAmount : 0,
    yesPercent: total > 0 ? (yesCount / total) * 100 : 50,
    noPercent: total > 0 ? (noCount / total) * 100 : 50,
    totalPool,
    prizePool,
  };
}

// ─── Badge variant (compact, for cards) ───

interface OddsBadgeProps {
  yesCount: number;
  noCount: number;
  betAmount: number;
  responseFormat: 0 | 1;
  className?: string;
}

export function BattleOddsBadge({
  yesCount,
  noCount,
  betAmount,
  responseFormat,
  className,
}: OddsBadgeProps) {
  const odds = useMemo(
    () => calculateOdds(yesCount, noCount, betAmount),
    [yesCount, noCount, betAmount],
  );

  const trueLabel = responseFormat === 0 ? 'YES' : 'UP';
  const falseLabel = responseFormat === 0 ? 'NO' : 'DOWN';

  if (yesCount + noCount === 0) return null;

  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      {yesCount > 0 && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <TrendingUp className="w-2.5 h-2.5" />
          {trueLabel} ×{odds.yesOdds.toFixed(1)}
        </span>
      )}
      {noCount > 0 && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
          <TrendingDown className="w-2.5 h-2.5" />
          {falseLabel} ×{odds.noOdds.toFixed(1)}
        </span>
      )}
    </div>
  );
}

// ─── Inline variant (for prediction selector) ───

interface OddsInlineProps {
  odds: number; // multiplier
  side: 'yes' | 'no';
  betAmount: number;
  className?: string;
}

export function BattleOddsInline({ odds, side, betAmount, className }: OddsInlineProps) {
  if (odds <= 0) return null;

  const netReturn = (odds - 1) * betAmount;
  const isPositive = netReturn > 0;

  return (
    <div className={cn(
      'flex items-center gap-1.5 mt-1.5 text-[11px]',
      className,
    )}>
      <span className={cn(
        'font-black text-sm',
        side === 'yes' ? 'text-emerald-400' : 'text-rose-400',
      )}>
        ×{odds.toFixed(2)}
      </span>
      {isPositive && (
        <span className="text-slate-500">
          (+{netReturn.toFixed(1)} TOKAMAK)
        </span>
      )}
    </div>
  );
}

// ─── Card variant (for detail page) ───

interface OddsCardProps {
  yesCount: number;
  noCount: number;
  betAmount: number;
  responseFormat: 0 | 1;
  selectedPrediction?: boolean | null;
  className?: string;
}

export function BattleOddsCard({
  yesCount,
  noCount,
  betAmount,
  responseFormat,
  selectedPrediction,
  className,
}: OddsCardProps) {
  const odds = useMemo(
    () => calculateOdds(yesCount, noCount, betAmount),
    [yesCount, noCount, betAmount],
  );

  const trueLabel = responseFormat === 0 ? 'YES' : 'UP';
  const falseLabel = responseFormat === 0 ? 'NO' : 'DOWN';
  const total = yesCount + noCount;

  if (total === 0) {
    return (
      <div className={cn('glass-card p-5 rounded-xl', className)}>
        <div className="flex items-center gap-2 mb-3">
          <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <Target className="w-4 h-4 text-amber-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-200">Odds</h3>
        </div>
        <div className="text-center py-4">
          <p className="text-sm text-slate-500">Odds will be displayed when participants join</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('glass-card p-5 rounded-xl', className)}>
      <div className="flex items-center gap-2 mb-4">
        <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <Target className="w-4 h-4 text-amber-400" />
        </div>
        <h3 className="text-lg font-bold text-slate-200">Odds</h3>
        <span className="ml-auto text-[10px] text-slate-500 font-medium">
          Real-time · 10% fee applied
        </span>
      </div>

      {/* Odds comparison */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {/* YES side */}
        <div className={cn(
          'relative p-4 rounded-xl border-2 text-center transition-all duration-300',
          selectedPrediction === true
            ? 'bg-emerald-500/10 border-emerald-500/40 battle-glow-emerald'
            : 'bg-slate-900/40 border-slate-800/40',
        )}>
          {selectedPrediction === true && (
            <div className="absolute top-2 right-2">
              <Zap className="w-3.5 h-3.5 text-amber-400 animate-vs-pulse" />
            </div>
          )}
          <div className="flex items-center justify-center gap-1 mb-2">
            <TrendingUp className={cn(
              'w-4 h-4',
              selectedPrediction === true ? 'text-emerald-400' : 'text-slate-400',
            )} />
            <span className={cn(
              'text-sm font-bold',
              selectedPrediction === true ? 'text-emerald-400' : 'text-slate-400',
            )}>
              {trueLabel}
            </span>
          </div>
          <div className={cn(
            'text-3xl font-black',
            selectedPrediction === true ? 'text-emerald-400' : 'text-slate-300',
          )}>
            ×{odds.yesOdds > 0 ? odds.yesOdds.toFixed(2) : '—'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {yesCount} ({odds.yesPercent.toFixed(0)}%)
          </div>
          {odds.yesOdds > 0 && (
            <div className="mt-2 px-2 py-1 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
              <span className="text-[10px] text-emerald-400/80">
                +{odds.yesReturn.toFixed(1)} TOKAMAK profit
              </span>
            </div>
          )}
        </div>

        {/* NO side */}
        <div className={cn(
          'relative p-4 rounded-xl border-2 text-center transition-all duration-300',
          selectedPrediction === false
            ? 'bg-rose-500/10 border-rose-500/40 battle-glow-rose'
            : 'bg-slate-900/40 border-slate-800/40',
        )}>
          {selectedPrediction === false && (
            <div className="absolute top-2 right-2">
              <Zap className="w-3.5 h-3.5 text-amber-400 animate-vs-pulse" />
            </div>
          )}
          <div className="flex items-center justify-center gap-1 mb-2">
            <TrendingDown className={cn(
              'w-4 h-4',
              selectedPrediction === false ? 'text-rose-400' : 'text-slate-400',
            )} />
            <span className={cn(
              'text-sm font-bold',
              selectedPrediction === false ? 'text-rose-400' : 'text-slate-400',
            )}>
              {falseLabel}
            </span>
          </div>
          <div className={cn(
            'text-3xl font-black',
            selectedPrediction === false ? 'text-rose-400' : 'text-slate-300',
          )}>
            ×{odds.noOdds > 0 ? odds.noOdds.toFixed(2) : '—'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {noCount} ({odds.noPercent.toFixed(0)}%)
          </div>
          {odds.noOdds > 0 && (
            <div className="mt-2 px-2 py-1 rounded-lg bg-rose-500/5 border border-rose-500/10">
              <span className="text-[10px] text-rose-400/80">
                +{odds.noReturn.toFixed(1)} TOKAMAK profit
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Insight */}
      {yesCount > 0 && noCount > 0 && (
        <div className="p-3 rounded-lg bg-slate-900/40 border border-slate-800/30 text-center">
          <p className="text-xs text-slate-400">
            {odds.yesOdds > odds.noOdds ? (
              <>
                <span className="font-bold text-emerald-400">{trueLabel}</span> side is minority →{' '}
                <span className="text-emerald-400 font-bold">×{odds.yesOdds.toFixed(2)}</span> high odds
              </>
            ) : odds.noOdds > odds.yesOdds ? (
              <>
                <span className="font-bold text-rose-400">{falseLabel}</span> side is minority →{' '}
                <span className="text-rose-400 font-bold">×{odds.noOdds.toFixed(2)}</span> high odds
              </>
            ) : (
              <>Both sides have equal odds</>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
