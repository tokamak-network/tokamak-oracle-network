'use client';

import { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { calculateOdds, BattleOddsInline } from './BattleOddsDisplay';

interface BattlePredictionSelectorProps {
  responseFormat: 0 | 1; // 0 = YES/NO, 1 = UP/DOWN
  selected: boolean | null;
  onSelect: (prediction: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
  /** Pass participant counts + betAmount to show live odds */
  yesCount?: number;
  noCount?: number;
  betAmount?: number; // in TOKAMAK
}

export function BattlePredictionSelector({
  responseFormat,
  selected,
  onSelect,
  disabled = false,
  compact = false,
  yesCount = 0,
  noCount = 0,
  betAmount = 0,
}: BattlePredictionSelectorProps) {
  const [hovered, setHovered] = useState<'true' | 'false' | null>(null);

  const trueLabel = responseFormat === 0 ? 'YES' : 'UP';
  const falseLabel = responseFormat === 0 ? 'NO' : 'DOWN';

  const showOdds = yesCount + noCount > 0 && betAmount > 0;
  const odds = useMemo(
    () => (showOdds ? calculateOdds(yesCount, noCount, betAmount) : null),
    [showOdds, yesCount, noCount, betAmount],
  );

  // Simulate odds if user picks this side
  const simYesOdds = useMemo(() => {
    if (!betAmount) return null;
    const newYes = selected === true ? yesCount : yesCount + 1;
    const newNo = selected === false ? noCount : noCount;
    return calculateOdds(newYes, newNo, betAmount);
  }, [yesCount, noCount, betAmount, selected]);

  const simNoOdds = useMemo(() => {
    if (!betAmount) return null;
    const newYes = selected === true ? yesCount : yesCount;
    const newNo = selected === false ? noCount : noCount + 1;
    return calculateOdds(newYes, newNo, betAmount);
  }, [yesCount, noCount, betAmount, selected]);

  if (compact) {
    return (
      <div className="flex gap-2">
        <button
          onClick={() => onSelect(true)}
          disabled={disabled}
          className={cn(
            'flex-1 flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-lg border font-bold text-sm transition-all duration-200',
            selected === true
              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400 battle-glow-emerald'
              : 'bg-slate-900/50 border-slate-700/50 text-slate-400 hover:bg-emerald-500/5 hover:border-emerald-500/30 hover:text-emerald-400',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          <span className="flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" />
            {trueLabel}
          </span>
          {odds && odds.yesOdds > 0 && (
            <span className="text-[10px] font-bold opacity-80">×{odds.yesOdds.toFixed(1)}</span>
          )}
        </button>
        <button
          onClick={() => onSelect(false)}
          disabled={disabled}
          className={cn(
            'flex-1 flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-lg border font-bold text-sm transition-all duration-200',
            selected === false
              ? 'bg-rose-500/15 border-rose-500/50 text-rose-400 battle-glow-rose'
              : 'bg-slate-900/50 border-slate-700/50 text-slate-400 hover:bg-rose-500/5 hover:border-rose-500/30 hover:text-rose-400',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          <span className="flex items-center gap-1.5">
            <TrendingDown className="w-4 h-4" />
            {falseLabel}
          </span>
          {odds && odds.noOdds > 0 && (
            <span className="text-[10px] font-bold opacity-80">×{odds.noOdds.toFixed(1)}</span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="battle-bg-vs rounded-xl p-1">
      <div className="flex items-stretch gap-0 relative">
        {/* TRUE / YES / UP Side */}
        <button
          onClick={() => onSelect(true)}
          onMouseEnter={() => setHovered('true')}
          onMouseLeave={() => setHovered(null)}
          disabled={disabled}
          className={cn(
            'flex-1 relative group flex flex-col items-center justify-center py-6 px-4 rounded-l-xl border-2 transition-all duration-300',
            selected === true
              ? 'bg-emerald-500/10 border-emerald-500/50 scale-[1.02] z-10 battle-glow-emerald'
              : selected === false
                ? 'bg-slate-900/50 border-slate-800/50 opacity-60'
                : 'bg-slate-900/30 border-slate-700/40 hover:bg-emerald-500/5 hover:border-emerald-500/30',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          {/* Glow effect on hover */}
          {(hovered === 'true' || selected === true) && (
            <div className="absolute inset-0 rounded-l-xl bg-gradient-to-br from-emerald-500/10 to-transparent pointer-events-none" />
          )}

          <div className={cn(
            'relative mb-3 p-3 rounded-full transition-all duration-300',
            selected === true
              ? 'bg-emerald-500/20 shadow-lg shadow-emerald-500/20'
              : 'bg-slate-800/60 group-hover:bg-emerald-500/10'
          )}>
            <TrendingUp className={cn(
              'w-8 h-8 transition-all duration-300',
              selected === true 
                ? 'text-emerald-400 scale-110' 
                : 'text-slate-400 group-hover:text-emerald-400'
            )} />
            {selected === true && (
              <div className="absolute -top-1 -right-1">
                <Zap className="w-4 h-4 text-amber-400 animate-vs-pulse" />
              </div>
            )}
          </div>

          <span className={cn(
            'text-2xl font-black tracking-wider transition-colors duration-300',
            selected === true
              ? 'text-emerald-400'
              : 'text-slate-400 group-hover:text-emerald-400'
          )}>
            {trueLabel}
          </span>

          <span className="text-xs text-slate-500 mt-1">
            {responseFormat === 0 ? 'Positive prediction' : 'Bullish prediction'}
          </span>

          {/* Odds display */}
          {showOdds && odds && odds.yesOdds > 0 && (
            <BattleOddsInline odds={odds.yesOdds} side="yes" betAmount={betAmount} className="mt-1" />
          )}

          {selected === true && (
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30">
              <span className="text-[10px] font-bold text-emerald-400">SELECTED</span>
            </div>
          )}
        </button>

        {/* VS Badge */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
          <div className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center font-black text-sm border-2',
            selected !== null
              ? 'bg-[#07070d] border-amber-500/50 text-amber-400'
              : 'bg-[#07070d] border-slate-600/50 text-slate-400 vs-flash'
          )}>
            VS
          </div>
        </div>

        {/* FALSE / NO / DOWN Side */}
        <button
          onClick={() => onSelect(false)}
          onMouseEnter={() => setHovered('false')}
          onMouseLeave={() => setHovered(null)}
          disabled={disabled}
          className={cn(
            'flex-1 relative group flex flex-col items-center justify-center py-6 px-4 rounded-r-xl border-2 transition-all duration-300',
            selected === false
              ? 'bg-rose-500/10 border-rose-500/50 scale-[1.02] z-10 battle-glow-rose'
              : selected === true
                ? 'bg-slate-900/50 border-slate-800/50 opacity-60'
                : 'bg-slate-900/30 border-slate-700/40 hover:bg-rose-500/5 hover:border-rose-500/30',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          {(hovered === 'false' || selected === false) && (
            <div className="absolute inset-0 rounded-r-xl bg-gradient-to-bl from-rose-500/10 to-transparent pointer-events-none" />
          )}

          <div className={cn(
            'relative mb-3 p-3 rounded-full transition-all duration-300',
            selected === false
              ? 'bg-rose-500/20 shadow-lg shadow-rose-500/20'
              : 'bg-slate-800/60 group-hover:bg-rose-500/10'
          )}>
            <TrendingDown className={cn(
              'w-8 h-8 transition-all duration-300',
              selected === false 
                ? 'text-rose-400 scale-110' 
                : 'text-slate-400 group-hover:text-rose-400'
            )} />
            {selected === false && (
              <div className="absolute -top-1 -right-1">
                <Zap className="w-4 h-4 text-amber-400 animate-vs-pulse" />
              </div>
            )}
          </div>

          <span className={cn(
            'text-2xl font-black tracking-wider transition-colors duration-300',
            selected === false
              ? 'text-rose-400'
              : 'text-slate-400 group-hover:text-rose-400'
          )}>
            {falseLabel}
          </span>

          <span className="text-xs text-slate-500 mt-1">
            {responseFormat === 0 ? 'Negative prediction' : 'Bearish prediction'}
          </span>

          {/* Odds display */}
          {showOdds && odds && odds.noOdds > 0 && (
            <BattleOddsInline odds={odds.noOdds} side="no" betAmount={betAmount} className="mt-1" />
          )}

          {selected === false && (
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/30">
              <span className="text-[10px] font-bold text-rose-400">SELECTED</span>
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
