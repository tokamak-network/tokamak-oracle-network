'use client';

import { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Layers,
  Users,
  Coins,
  Trophy,
  Clock,
  Shield,
  Swords,
  Play,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  Flame,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { shortenAddress } from '@/lib/utils';
import { formatTimestamp } from '@/lib/format';
import { useBattleSeriesDetail } from '@/hooks/useBattleSeries';
import { BattleSeriesProgress } from '@/components/battle/BattleSeriesProgress';
import { BattlePredictionBar } from '@/components/battle/BattlePredictionBar';
import { BattleCountdown } from '@/components/battle/BattleCountdown';
import { BattleOddsCard } from '@/components/battle/BattleOddsDisplay';

const FORMAT_LABELS: Record<string, string> = {
  BEST_OF_3: 'Best of 3',
  BEST_OF_5: 'Best of 5',
  BEST_OF_7: 'Best of 7',
};

export default function SeriesDetailPage() {
  const params = useParams();
  const seriesId = params.seriesId as string;

  const { series, currentRound, getRoundGame, advanceToNextRound, loading } =
    useBattleSeriesDetail(seriesId);

  const [viewRound, setViewRound] = useState<number | null>(null);
  const activeViewRound = viewRound ?? currentRound;

  const roundGame = useMemo(
    () => getRoundGame(activeViewRound),
    [getRoundGame, activeViewRound],
  );

  if (!series) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="glass-card p-12 text-center battle-bg-gradient rounded-xl">
          <Layers className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-300 mb-2">Series not found</h2>
          <Link href="/battle" className="btn-primary inline-flex items-center gap-2 mt-4">
            <ArrowLeft className="w-4 h-4" />
            List
          </Link>
        </div>
      </div>
    );
  }

  const betAmountTON = Number(series.betAmount) / 1e18;
  const totalPool = betAmountTON * series.participants.length * series.totalRounds;

  // Get prediction counts for current round
  const { yesCount, noCount } = useMemo(() => {
    if (!roundGame) return { yesCount: 0, noCount: 0 };
    const yes = roundGame.participants.filter(p => p.prediction).length;
    return { yesCount: yes, noCount: roundGame.participants.length - yes };
  }, [roundGame]);

  const statusColor =
    series.status === 'RECRUITING'
      ? 'text-blue-400'
      : series.status === 'IN_PROGRESS'
        ? 'text-amber-400'
        : series.status === 'COMPLETED'
          ? 'text-emerald-400'
          : 'text-slate-400';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* ===== ARENA HEADER ===== */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/30">
        <div className="absolute inset-0 battle-bg-gradient" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#07070d]/60" />

        <div className="relative z-10 p-6 md:p-8">
          {/* Back + Status */}
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/battle"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/30 text-slate-400 hover:text-slate-200 transition-colors text-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              List
            </Link>
            <div className="flex items-center gap-2">
              <span className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border',
                series.status === 'RECRUITING' ? 'bg-blue-500/10 border-blue-500/20' :
                series.status === 'IN_PROGRESS' ? 'bg-amber-500/10 border-amber-500/20' :
                series.status === 'COMPLETED' ? 'bg-emerald-500/10 border-emerald-500/20' :
                'bg-slate-500/10 border-slate-500/20',
                statusColor,
              )}>
                <Layers className="w-3.5 h-3.5" />
                {series.status === 'RECRUITING' ? 'Recruiting' :
                 series.status === 'IN_PROGRESS' ? 'In Progress' :
                 series.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}
              </span>
              <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                {FORMAT_LABELS[series.format]}
              </span>
            </div>
          </div>

          {/* Title */}
          <h1 className="text-2xl md:text-3xl font-black text-slate-100 leading-tight mb-2">
            {series.title}
          </h1>
          <p className="text-sm text-slate-400 mb-4">{series.prompt}</p>

          {/* Score (Big) */}
          <div className="flex items-center justify-center gap-6 mb-6">
            <div className="text-center">
              <p className="text-xs text-emerald-400/70 font-bold mb-1">
                {series.responseFormat === 0 ? 'YES' : 'UP'}
              </p>
              <p className="text-5xl font-black text-emerald-400 drop-shadow-[0_0_12px_rgba(16,185,129,0.3)]">
                {series.score.yes}
              </p>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-black text-slate-500">:</span>
              <span className="text-[10px] text-slate-600 mt-1">SCORE</span>
            </div>
            <div className="text-center">
              <p className="text-xs text-rose-400/70 font-bold mb-1">
                {series.responseFormat === 0 ? 'NO' : 'DOWN'}
              </p>
              <p className="text-5xl font-black text-rose-400 drop-shadow-[0_0_12px_rgba(244,63,94,0.3)]">
                {series.score.no}
              </p>
            </div>
          </div>

          {/* Series Progress Navigation */}
          <div className="flex justify-center mb-4">
            <BattleSeriesProgress
              rounds={series.rounds}
              totalRounds={series.totalRounds}
              activeRound={activeViewRound}
              onRoundClick={setViewRound}
            />
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: Coins, label: 'Round Bet', value: `${betAmountTON} TOKAMAK`, color: 'text-amber-400' },
              { icon: Users, label: 'Players', value: `${series.participants.length}`, color: 'text-blue-400' },
              { icon: Trophy, label: 'Total Prize Pool', value: `${totalPool.toFixed(0)} TOKAMAK`, color: 'text-emerald-400' },
              { icon: Clock, label: 'Round', value: `R${activeViewRound}/${series.totalRounds}`, color: 'text-purple-400' },
            ].map((stat, i) => (
              <div
                key={i}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-900/50 border border-slate-800/40"
              >
                <div className="p-1.5 rounded-lg bg-slate-800/60">
                  <stat.icon className={cn('w-4 h-4', stat.color)} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 font-medium">{stat.label}</p>
                  <p className={cn('text-sm font-bold', stat.color)}>{stat.value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-purple-500 via-brand to-purple-500" />
      </div>

      {/* ===== WINNER BANNER ===== */}
      {series.seriesWinner && (
        <div className="glass-card p-6 rounded-xl text-center bg-gradient-to-r from-amber-500/5 to-emerald-500/5 border border-amber-500/20">
          <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-3 drop-shadow-[0_0_12px_rgba(251,191,36,0.3)]" />
          <h2 className="text-2xl font-black text-amber-400 mb-1">🏆 Series Victory!</h2>
          <p className="text-slate-400">
            <span className={cn(
              'font-bold',
              series.seriesWinner === 'YES' ? 'text-emerald-400' : 'text-rose-400',
            )}>
              {series.responseFormat === 0
                ? (series.seriesWinner === 'YES' ? 'YES' : 'NO')
                : (series.seriesWinner === 'YES' ? 'UP' : 'DOWN')
              }
            </span>{' '}
            side won the series {series.score.yes > series.score.no ? series.score.yes : series.score.no}:{series.score.yes > series.score.no ? series.score.no : series.score.yes}!
          </p>
        </div>
      )}

      {/* ===== ROUND CONTENT ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left — Round detail */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-200 flex items-center gap-2">
                <Swords className="w-5 h-5 text-brand" />
                Round {activeViewRound}
              </h3>

              {roundGame && (
                <Link
                  href={`/battle/${roundGame.gameKey}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-brand/10 text-brand border border-brand/20 hover:bg-brand/20 transition-all"
                >
                  Battle Arena
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>

            {roundGame ? (
              <div className="space-y-4">
                {/* Prompt */}
                <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/30">
                  <p className="text-sm text-slate-300">{roundGame.prompt}</p>
                </div>

                {/* Prediction bar */}
                {roundGame.participants.length > 0 && (
                  <BattlePredictionBar
                    yesCount={yesCount}
                    noCount={noCount}
                    responseFormat={roundGame.responseFormat}
                    size="lg"
                  />
                )}

                {/* Countdown */}
                <BattleCountdown executeAt={roundGame.executeAt} variant="full" />

                {/* Status */}
                <div className="flex items-center gap-2">
                  <span className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold border',
                    roundGame.status === 'RECRUITING' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' :
                    roundGame.status === 'STARTED' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                    'bg-slate-500/10 border-slate-500/20 text-slate-400',
                  )}>
                    {roundGame.status === 'RECRUITING' ? 'Recruiting' :
                     roundGame.status === 'READY' ? 'Ready' :
                     roundGame.status === 'STARTED' ? 'In Progress' : roundGame.status}
                  </span>
                  <span className="text-xs text-slate-500">
                    {roundGame.participants.length} joined
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Clock className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-500">This round will start when the previous round is completed</p>
              </div>
            )}
          </div>

          {/* Odds for current round */}
          {roundGame && roundGame.participants.length > 0 && (
            <BattleOddsCard
              yesCount={yesCount}
              noCount={noCount}
              betAmount={betAmountTON}
              responseFormat={series.responseFormat}
            />
          )}
        </div>

        {/* Right — Round results history */}
        <div className="space-y-6">
          {/* Rounds Summary */}
          <div className="glass-card rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-800/40">
              <h3 className="text-lg font-bold text-slate-200 flex items-center gap-2">
                <Layers className="w-5 h-5 text-purple-400" />
                Round History
              </h3>
            </div>

            <div className="p-3 space-y-1.5 max-h-96 overflow-y-auto custom-scrollbar">
              {series.rounds.map((round) => {
                const rGame = getRoundGame(round.roundNumber);
                const isViewing = round.roundNumber === activeViewRound;

                return (
                  <button
                    key={round.roundNumber}
                    onClick={() => setViewRound(round.roundNumber)}
                    className={cn(
                      'w-full flex items-center justify-between p-3 rounded-xl transition-all duration-200',
                      'border hover:bg-slate-800/40',
                      isViewing
                        ? 'bg-brand/5 border-brand/30'
                        : 'bg-slate-900/40 border-slate-800/30',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border-2',
                        round.status === 'COMPLETED' && round.winningSide === true
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                          : round.status === 'COMPLETED' && round.winningSide === false
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-400'
                            : round.status === 'RECRUITING' || round.status === 'IN_PROGRESS'
                              ? 'bg-amber-500/10 border-amber-500/50 text-amber-400'
                              : 'bg-slate-900/30 border-slate-700/40 text-slate-600',
                      )}>
                        R{round.roundNumber}
                      </span>
                      <div className="text-left">
                        <p className="text-sm font-medium text-slate-300">
                          Round {round.roundNumber}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {round.status === 'COMPLETED'
                            ? `${round.winningSide ? (series.responseFormat === 0 ? 'YES' : 'UP') : (series.responseFormat === 0 ? 'NO' : 'DOWN')} Win`
                            : round.status === 'RECRUITING'
                              ? 'Recruiting'
                              : round.status === 'IN_PROGRESS'
                                ? 'In Progress'
                                : 'Pending'}
                        </p>
                      </div>
                    </div>

                    {round.status === 'COMPLETED' && (
                      <span className={cn(
                        'text-xs font-bold',
                        round.winningSide ? 'text-emerald-400' : 'text-rose-400',
                      )}>
                        {round.winningSide
                          ? (series.responseFormat === 0 ? 'YES' : 'UP')
                          : (series.responseFormat === 0 ? 'NO' : 'DOWN')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Series Info */}
          <div className="glass-card p-5 rounded-xl">
            <h3 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-slate-400" />
              Series Info
            </h3>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                <span className="text-slate-500">Creator</span>
                <span className="font-mono text-slate-300 text-xs">{shortenAddress(series.creator, 6)}</span>
              </div>
              <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                <span className="text-slate-500">Format</span>
                <span className="text-purple-400 text-xs font-bold">{FORMAT_LABELS[series.format]}</span>
              </div>
              <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                <span className="text-slate-500">Round Interval</span>
                <span className="text-slate-300 text-xs">
                  {series.roundInterval >= 3600
                    ? `${series.roundInterval / 3600}h`
                    : `${series.roundInterval / 60}m`}
                </span>
              </div>
              <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                <span className="text-slate-500">Win Condition</span>
                <span className="text-slate-300 text-xs">{series.winThreshold} wins</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
