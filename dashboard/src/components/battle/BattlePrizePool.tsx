'use client';

import { useEffect, useState, useMemo } from 'react';
import { Trophy, Coins, Users, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BattlePrizePoolProps {
  betAmount: bigint;
  participantCount: number;
  className?: string;
}

export function BattlePrizePool({ betAmount, participantCount, className }: BattlePrizePoolProps) {
  const [mounted, setMounted] = useState(false);
  const [displayedTotal, setDisplayedTotal] = useState(0);

  const totalPool = (Number(betAmount) * participantCount) / 1e18;
  const winnerPool = totalPool * 0.9;
  const treasuryPool = totalPool * 0.1;
  const betAmountTON = Number(betAmount) / 1e18;

  // Animated count up
  useEffect(() => {
    setMounted(true);
    if (totalPool === 0) return;

    const duration = 800;
    const steps = 30;
    const increment = totalPool / steps;
    let current = 0;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      current = Math.min(totalPool, increment * step);
      setDisplayedTotal(current);
      if (step >= steps) clearInterval(timer);
    }, duration / steps);

    return () => clearInterval(timer);
  }, [totalPool]);

  // Coin stack icons
  const coinStacks = useMemo(() => {
    const count = Math.min(participantCount, 8);
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      delay: i * 0.1,
    }));
  }, [participantCount]);

  return (
    <div className={cn('glass-card overflow-hidden', className)}>
      {/* Top gradient accent */}
      <div className="h-1 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500" />

      <div className="p-5">
        {/* Header */}
        <div className="flex items-center gap-2.5 mb-5">
          <div className="relative p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <Trophy className="w-5 h-5 text-amber-400" />
            {totalPool > 0 && (
              <Sparkles className="absolute -top-1 -right-1 w-3 h-3 text-amber-300 animate-vs-pulse" />
            )}
          </div>
          <h3 className="text-lg font-bold text-slate-200">Prize Pool</h3>
        </div>

        {/* Main Prize Display */}
        <div className="relative text-center py-4 mb-4">
          {/* Background glow */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className={cn(
              'w-32 h-32 rounded-full blur-3xl transition-all duration-700',
              totalPool > 0 ? 'bg-amber-500/10' : 'bg-slate-700/5'
            )} />
          </div>

          {/* Coin stack animation */}
          <div className="flex justify-center gap-1 mb-3">
            {coinStacks.map(coin => (
              <div
                key={coin.id}
                className={cn(
                  'w-6 h-6 rounded-full border-2 flex items-center justify-center',
                  mounted ? 'join-pop' : 'opacity-0',
                  'bg-gradient-to-br from-amber-400 to-amber-600 border-amber-300/50'
                )}
                style={{ animationDelay: `${coin.delay}s` }}
              >
                <span className="text-[8px] font-bold text-amber-900">T</span>
              </div>
            ))}
          </div>

          {/* Total Amount */}
          <div className="relative">
            <p className={cn(
              'text-4xl font-black tracking-tight transition-all duration-300',
              totalPool > 0 
                ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)]'
                : 'text-slate-600'
            )}>
              {displayedTotal.toFixed(displayedTotal >= 100 ? 0 : 1)}
              <span className="text-lg ml-1 font-medium text-amber-500/70">TOKAMAK</span>
            </p>
          </div>

          <p className="text-xs text-slate-500 mt-1">Total bet amount</p>
        </div>

        {/* Distribution Breakdown */}
        <div className="space-y-2.5">
          {/* Prize bar visualization */}
          <div className="relative h-3 rounded-full overflow-hidden bg-slate-800/80 border border-slate-700/30">
            {totalPool > 0 && (
              <>
                <div
                  className="absolute inset-y-0 left-0 rounded-l-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-700"
                  style={{ width: '90%' }}
                />
                <div
                  className="absolute inset-y-0 right-0 rounded-r-full bg-gradient-to-r from-slate-500 to-slate-400 transition-all duration-700"
                  style={{ width: '10%' }}
                />
              </>
            )}
          </div>

          {/* Labels */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/15">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" />
                <span className="text-xs text-slate-400">Winner share</span>
              </div>
              <span className="text-sm font-bold text-emerald-400 block truncate">
                {winnerPool.toFixed(1)} TOKAMAK
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-500/5 border border-slate-600/15">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-500 flex-shrink-0" />
                <span className="text-xs text-slate-400">Treasury</span>
              </div>
              <span className="text-sm font-bold text-slate-400 block truncate">
                {treasuryPool.toFixed(1)} TOKAMAK
              </span>
            </div>
          </div>
        </div>

        {/* Per-participant info */}
        <div className="mt-4 pt-3 border-t border-slate-800/50">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-500">
              <Users className="w-3.5 h-3.5" />
              {participantCount} participants
            </span>
            <span className="flex items-center gap-1.5 text-slate-500">
              <Coins className="w-3.5 h-3.5" />
              {betAmountTON} TOKAMAK per person
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
