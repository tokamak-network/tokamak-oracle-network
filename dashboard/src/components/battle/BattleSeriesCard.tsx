'use client';

import Link from 'next/link';
import { Layers, Users, Coins, Trophy, Clock, Flame } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OffchainBattleSeries } from '@/lib/battleStorage';
import { BattleSeriesProgress } from './BattleSeriesProgress';

interface BattleSeriesCardProps {
  series: OffchainBattleSeries;
  index?: number;
}

const FORMAT_LABELS: Record<string, string> = {
  BEST_OF_3: 'Best of 3',
  BEST_OF_5: 'Best of 5',
  BEST_OF_7: 'Best of 7',
};

const STATUS_CONFIG = {
  RECRUITING: {
    label: 'Recruiting',
    color: 'text-blue-400',
    bg: 'bg-blue-500/10 border-blue-500/25',
    cardBorder: 'border-blue-500/15 hover:border-blue-500/35',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10 border-amber-500/25',
    cardBorder: 'border-amber-500/15 hover:border-amber-500/35',
  },
  COMPLETED: {
    label: 'Completed',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10 border-emerald-500/25',
    cardBorder: 'border-emerald-500/15 hover:border-emerald-500/35',
  },
  CANCELLED: {
    label: 'Cancelled',
    color: 'text-slate-400',
    bg: 'bg-slate-500/10 border-slate-600/25',
    cardBorder: 'border-slate-700/30',
  },
};

export function BattleSeriesCard({ series, index = 0 }: BattleSeriesCardProps) {
  const status = STATUS_CONFIG[series.status];
  const currentRound =
    series.rounds.find(r => r.status === 'RECRUITING' || r.status === 'IN_PROGRESS')?.roundNumber ??
    series.totalRounds;
  const totalPool =
    (Number(series.betAmount) / 1e18) * series.participants.length * series.totalRounds;
  const isHot = series.participants.length >= 4;

  return (
    <Link href={`/battle/series/${series.seriesId}`}>
      <div
        className={cn(
          'glass-card relative overflow-hidden rounded-xl transition-all duration-300 cursor-pointer group',
          'hover:shadow-lg hover:shadow-brand/5',
          status.cardBorder,
          'battle-card-float',
        )}
        style={{ animationDelay: `${index * 0.1}s` }}
      >
        {/* Top accent — purple gradient for series */}
        <div className="h-[2px] w-full bg-gradient-to-r from-purple-500 via-brand to-purple-500" />

        <div className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border',
                  status.bg,
                  status.color,
                )}
              >
                <Layers className="w-3 h-3" />
                {status.label}
              </span>
              <span className="px-2 py-1 rounded-lg text-xs font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                {FORMAT_LABELS[series.format]}
              </span>
              {isHot && (
                <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-xs font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">
                  <Flame className="w-3 h-3" />
                  HOT
                </span>
              )}
            </div>
          </div>

          {/* Title */}
          <h3 className="font-bold text-slate-200 mb-2 line-clamp-2 leading-snug group-hover:text-brand-light transition-colors duration-200">
            {series.title}
          </h3>

          {/* Format badge + score */}
          <div className="flex items-center gap-3 mb-3">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-brand/10 text-brand border border-brand/20">
              {series.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black text-emerald-400">{series.score.yes}</span>
              <span className="text-xs text-slate-500">:</span>
              <span className="text-sm font-black text-rose-400">{series.score.no}</span>
            </div>
            <span className="text-xs text-slate-500">
              R{currentRound}/{series.totalRounds}
            </span>
          </div>

          {/* Series progress dots */}
          <div className="mb-3">
            <BattleSeriesProgress
              rounds={series.rounds}
              totalRounds={series.totalRounds}
              compact
            />
          </div>

          {/* Info row */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="flex flex-col items-center p-2 rounded-lg bg-slate-900/40 border border-slate-800/30">
              <Coins className="w-3.5 h-3.5 text-amber-400 mb-1" />
              <span className="text-xs font-bold text-slate-300">
                {Number(series.betAmount) / 1e18}
              </span>
              <span className="text-[10px] text-slate-500">TOKAMAK/R</span>
            </div>
            <div className="flex flex-col items-center p-2 rounded-lg bg-slate-900/40 border border-slate-800/30">
              <Users className="w-3.5 h-3.5 text-blue-400 mb-1" />
              <span className="text-xs font-bold text-slate-300">
                {series.participants.length}
              </span>
              <span className="text-[10px] text-slate-500">Joined</span>
            </div>
            <div className="flex flex-col items-center p-2 rounded-lg bg-slate-900/40 border border-slate-800/30">
              <Trophy className="w-3.5 h-3.5 text-emerald-400 mb-1" />
              <span className="text-xs font-bold text-slate-300">
                {totalPool > 0 ? totalPool.toFixed(0) : '—'}
              </span>
              <span className="text-[10px] text-slate-500">Total Prize</span>
            </div>
          </div>

          {/* Winner or current status */}
          {series.seriesWinner && (
            <div className="p-2.5 rounded-lg bg-gradient-to-r from-amber-500/5 to-emerald-500/5 border border-amber-500/20 text-center">
              <span className="text-xs font-bold text-amber-400">
                🏆 {series.responseFormat === 0
                  ? (series.seriesWinner === 'YES' ? 'YES' : 'NO')
                  : (series.seriesWinner === 'YES' ? 'UP' : 'DOWN')
                } side Series Victory!
              </span>
            </div>
          )}
        </div>

        {/* Hover shimmer */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.02] to-transparent" />
        </div>
      </div>
    </Link>
  );
}
