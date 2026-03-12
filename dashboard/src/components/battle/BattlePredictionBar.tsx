'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BattlePredictionBarProps {
  yesCount: number;
  noCount: number;
  responseFormat: 0 | 1; // 0 = YES/NO, 1 = UP/DOWN
  className?: string;
  showLabels?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BattlePredictionBar({
  yesCount,
  noCount,
  responseFormat,
  className,
  showLabels = true,
  size = 'md',
}: BattlePredictionBarProps) {
  const [animatedYesPct, setAnimatedYesPct] = useState(50);
  const total = yesCount + noCount;
  const yesPct = total > 0 ? (yesCount / total) * 100 : 50;
  const noPct = total > 0 ? (noCount / total) * 100 : 50;

  const trueLabel = responseFormat === 0 ? 'YES' : 'UP';
  const falseLabel = responseFormat === 0 ? 'NO' : 'DOWN';

  // Animate the bar
  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedYesPct(yesPct);
    }, 100);
    return () => clearTimeout(timer);
  }, [yesPct]);

  const barHeight = size === 'sm' ? 'h-5' : size === 'lg' ? 'h-10' : 'h-7';
  const fontSize = size === 'sm' ? 'text-[10px]' : size === 'lg' ? 'text-sm' : 'text-xs';

  const isHot = total >= 5; // "Hot" battle
  const isDominating = Math.abs(yesPct - 50) > 25; // One side dominating

  return (
    <div className={cn('space-y-2', className)}>
      {/* Bar */}
      <div className={cn(
        'relative rounded-full overflow-hidden border',
        barHeight,
        isHot ? 'border-amber-500/20' : 'border-slate-700/30',
        'bg-slate-800/60'
      )}>
        {/* YES/UP side */}
        <div
          className={cn(
            'absolute inset-y-0 left-0 flex items-center transition-all duration-700 ease-out',
            'bg-gradient-to-r from-emerald-600 to-emerald-500',
          )}
          style={{ width: `${animatedYesPct}%` }}
        >
          {animatedYesPct > 20 && (
            <span className={cn(
              'pl-2 font-bold text-white/90 whitespace-nowrap', fontSize
            )}>
              {trueLabel} {yesCount}
            </span>
          )}
          {/* Pulse overlay when dominating */}
          {isDominating && yesPct > 70 && (
            <div className="absolute inset-0 bg-emerald-400/10 animate-pulse" />
          )}
        </div>

        {/* NO/DOWN side */}
        <div
          className={cn(
            'absolute inset-y-0 right-0 flex items-center justify-end transition-all duration-700 ease-out',
            'bg-gradient-to-l from-rose-600 to-rose-500',
          )}
          style={{ width: `${100 - animatedYesPct}%` }}
        >
          {(100 - animatedYesPct) > 20 && (
            <span className={cn(
              'pr-2 font-bold text-white/90 whitespace-nowrap', fontSize
            )}>
              {noCount} {falseLabel}
            </span>
          )}
          {isDominating && noPct > 70 && (
            <div className="absolute inset-0 bg-rose-400/10 animate-pulse" />
          )}
        </div>

        {/* Center divider */}
        {total > 0 && (
          <div
            className="absolute inset-y-0 w-[2px] bg-white/20 z-10 transition-all duration-700"
            style={{ left: `${animatedYesPct}%` }}
          />
        )}

        {/* "Hot" fire indicator */}
        {isHot && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
            <Flame className="w-3 h-3 text-amber-400 fire-text" />
          </div>
        )}
      </div>

      {/* Labels */}
      {showLabels && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className={cn(
              'flex items-center gap-1 px-2 py-0.5 rounded-md',
              yesPct >= noPct
                ? 'bg-emerald-500/10 border border-emerald-500/20'
                : 'bg-slate-800/50 border border-slate-700/30'
            )}>
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              <span className={cn(
                'text-xs font-bold',
                yesPct >= noPct ? 'text-emerald-400' : 'text-slate-400'
              )}>
                {trueLabel}
              </span>
              <span className="text-[10px] text-slate-500">
                {yesCount} ({yesPct.toFixed(0)}%)
              </span>
            </div>
          </div>

          {total > 0 && (
            <span className="text-[10px] text-slate-600">
              Total {total}
            </span>
          )}

          <div className="flex items-center gap-1.5">
            <div className={cn(
              'flex items-center gap-1 px-2 py-0.5 rounded-md',
              noPct > yesPct
                ? 'bg-rose-500/10 border border-rose-500/20'
                : 'bg-slate-800/50 border border-slate-700/30'
            )}>
              <span className="text-[10px] text-slate-500">
                ({noPct.toFixed(0)}%) {noCount}
              </span>
              <span className={cn(
                'text-xs font-bold',
                noPct > yesPct ? 'text-rose-400' : 'text-slate-400'
              )}>
                {falseLabel}
              </span>
              <TrendingDown className="w-3 h-3 text-rose-400" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
