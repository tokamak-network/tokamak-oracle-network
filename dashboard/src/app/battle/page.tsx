'use client';

import Link from 'next/link';
import {
  Swords,
  Plus,
  Users,
  Clock,
  TrendingUp,
  TrendingDown,
  Trophy,
  Play,
  Eye,
  CheckCircle,
  Share2,
  X as TwitterIcon,
  Flame,
  Coins,
  Zap,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { useReadContracts } from 'wagmi';
import { Hex } from 'viem';
import { useOffchainBattle } from '@/hooks/useOffchainBattle';
import { contracts } from '@/config/contracts';
import { formatGameKey, generateGameURL } from '@/lib/battleSigning';
import { formatTimestamp } from '@/lib/format';
import { shortenAddress, cn } from '@/lib/utils';
import { OffchainBattleGame } from '@/lib/battleStorage';
import { BattleHeroBanner } from '@/components/battle/BattleHeroBanner';
import { BattlePredictionBar } from '@/components/battle/BattlePredictionBar';
import { BattleAvatarStack } from '@/components/battle/BattleParticipantAvatar';
import { BattleCountdown } from '@/components/battle/BattleCountdown';
import { BattleOddsBadge } from '@/components/battle/BattleOddsDisplay';
import { BattleSeriesCard } from '@/components/battle/BattleSeriesCard';
import { getAllSeries, type OffchainBattleSeries } from '@/lib/battleStorage';

/** On-chain game state fetched in batch */
interface OnchainGameInfo {
  status: number;   // 0=InProgress, 1=Completed, 2=Failed
  result: string;
}

export default function BattlePage() {
  const {
    games,
    loading,
    refreshGames,
    isParticipating,
    isCreator
  } = useOffchainBattle();

  const [filter, setFilter] = useState<'all' | 'recruiting' | 'started' | 'my-games' | 'series'>('all');
  const [seriesList, setSeriesList] = useState<OffchainBattleSeries[]>([]);

  // Batch-read on-chain status for STARTED games
  const startedGames = useMemo(
    () => games.filter(g => g.status === 'STARTED' && g.onchainGameId != null),
    [games],
  );

  const { data: onchainBatchData } = useReadContracts({
    contracts: startedGames.map(g => ({
      address: contracts.oracleBattle.address as Hex,
      abi: contracts.oracleBattle.abi,
      functionName: 'getBattleGame',
      args: [g.onchainGameId!],
    })),
  });

  // Map gameKey → on-chain info
  const onchainInfoMap = useMemo(() => {
    const map = new Map<string, OnchainGameInfo>();
    if (!onchainBatchData) return map;
    startedGames.forEach((g, i) => {
      const r = onchainBatchData[i]?.result as any;
      if (r) {
        map.set(g.gameKey, {
          status: Number(r.status),
          result: (r.result as string) || '',
        });
      }
    });
    return map;
  }, [onchainBatchData, startedGames]);

  useEffect(() => {
    refreshGames();
    setSeriesList(getAllSeries());

    const handleSeriesUpdate = () => setSeriesList(getAllSeries());
    window.addEventListener('battleSeriesUpdated', handleSeriesUpdate);
    window.addEventListener('battleSeriesDeleted', handleSeriesUpdate);
    return () => {
      window.removeEventListener('battleSeriesUpdated', handleSeriesUpdate);
      window.removeEventListener('battleSeriesDeleted', handleSeriesUpdate);
    };
  }, [refreshGames]);

  const filteredGames = games.filter(game => {
    switch (filter) {
      case 'recruiting':
        return game.status === 'RECRUITING' || game.status === 'READY';
      case 'started':
        return game.status === 'STARTED';
      case 'my-games':
        return isParticipating(game.gameKey) || isCreator(game.gameKey);
      default:
        return true;
    }
  });

  // Stats for hero banner
  const activeGames = useMemo(() =>
    games.filter(g => g.status === 'RECRUITING' || g.status === 'READY' || g.status === 'STARTED').length,
    [games]
  );
  const totalPrizePool = useMemo(() =>
    games.reduce((sum, g) => sum + (Number(g.betAmount) * g.participants.length) / 1e18, 0),
    [games]
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <BattleHeroBanner
        totalGames={games.length}
        activeGames={activeGames}
        totalPrizePool={Math.round(totalPrizePool)}
      />

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/60 border border-slate-800/50 w-fit">
        {[
          { key: 'all', label: 'All', icon: Swords },
          { key: 'recruiting', label: 'Recruiting', icon: Users },
          { key: 'started', label: 'In Progress', icon: Flame },
          { key: 'my-games', label: 'My Games', icon: Trophy },
          { key: 'series', label: 'Series', icon: Layers },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setFilter(key as any)}
            className={cn(
              'flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200',
              filter === key
                ? 'bg-brand/15 text-brand border border-brand/30 shadow-sm shadow-brand/10'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            )}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
            {key === 'recruiting' && activeGames > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-bold">
                {games.filter(g => g.status === 'RECRUITING' || g.status === 'READY').length}
              </span>
            )}
            {key === 'series' && seriesList.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 text-[10px] font-bold">
                {seriesList.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Series Grid */}
      {filter === 'series' ? (
        seriesList.length === 0 ? (
          <div className="glass-card p-12 text-center battle-bg-gradient rounded-xl">
            <Layers className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-slate-300 mb-2">No series found</h3>
            <p className="text-slate-500 mb-6">Create an N-round series battle!</p>
            <Link
              href="/battle/series/create"
              className="group relative inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-gradient-brand overflow-hidden transition-all hover:scale-105 hover:shadow-lg hover:shadow-brand/20"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
              <Layers className="w-5 h-5 relative z-10" />
              <span className="relative z-10">Create Series</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Link
                href="/battle/series/create"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold bg-brand/10 text-brand border border-brand/30 hover:bg-brand/20 transition-all"
              >
                <Plus className="w-4 h-4" />
                New Series
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {seriesList.map((series, index) => (
                <BattleSeriesCard key={series.seriesId} series={series} index={index} />
              ))}
            </div>
          </div>
        )
      ) :

      /* Games Grid */
      loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="glass-card p-5 animate-pulse rounded-xl">
              <div className="space-y-3">
                <div className="h-5 bg-slate-700/50 rounded w-3/4" />
                <div className="h-4 bg-slate-800/50 rounded w-1/2" />
                <div className="h-6 bg-slate-800/50 rounded-full w-full mt-4" />
                <div className="flex justify-between mt-3">
                  <div className="h-3 bg-slate-800/50 rounded w-1/4" />
                  <div className="h-3 bg-slate-800/50 rounded w-1/4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="glass-card p-12 text-center battle-bg-gradient rounded-xl">
          <div className="relative inline-block mb-4">
            <Swords className="w-16 h-16 text-slate-600" />
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-brand/20 border border-brand/30 flex items-center justify-center">
              <Plus className="w-3 h-3 text-brand" />
            </div>
          </div>
          <h3 className="text-xl font-bold text-slate-300 mb-2">
            {filter === 'recruiting' ? 'No recruiting games' :
             filter === 'started' ? 'No in-progress games' :
             filter === 'my-games' ? 'No games you\'ve joined' :
             'No games yet'}
          </h3>
          <p className="text-slate-500 mb-6 max-w-md mx-auto">
            Start your first Oracle Battle! Win prizes based on your predictions.
          </p>
          <Link
            href="/battle/create"
            className="group relative inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-gradient-brand overflow-hidden transition-all hover:scale-105 hover:shadow-lg hover:shadow-brand/20"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
            <Plus className="w-5 h-5 relative z-10" />
            <span className="relative z-10">Create First Game</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGames.map((game, index) => (
            <BattleGameCard
              key={game.gameKey}
              game={game}
              isParticipating={isParticipating(game.gameKey)}
              isCreator={isCreator(game.gameKey)}
              onchainInfo={onchainInfoMap.get(game.gameKey)}
              index={index}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface BattleGameCardProps {
  game: OffchainBattleGame;
  isParticipating: boolean;
  isCreator: boolean;
  onchainInfo?: OnchainGameInfo;
  index: number;
}

function BattleGameCard({ game, isParticipating, isCreator, onchainInfo, index }: BattleGameCardProps) {
  const [shareExpanded, setShareExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleShareClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      const gameURL = generateGameURL(game.gameKey);
      await navigator.clipboard.writeText(gameURL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const handleTwitterShare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const gameURL = generateGameURL(game.gameKey);
    const text = encodeURIComponent(`🎯 Oracle Battle!\n\n"${game.prompt}"\n\n💰 ${Number(game.betAmount) / 1e18} TOKAMAK\n\n${gameURL}`);
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  const statusConfig: Record<string, { label: string; color: string; bgColor: string; cardBorder: string; icon: typeof Users; beacon: boolean }> = {
    RECRUITING: {
      label: 'Recruiting',
      color: 'text-blue-400',
      bgColor: 'bg-blue-500/10 border-blue-500/25',
      cardBorder: 'border-blue-500/15 hover:border-blue-500/35',
      icon: Users,
      beacon: true,
    },
    READY: {
      label: 'Ready',
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10 border-emerald-500/25',
      cardBorder: 'border-emerald-500/15 hover:border-emerald-500/35',
      icon: Play,
      beacon: false,
    },
    STARTED: {
      label: 'In Progress',
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/10 border-amber-500/25',
      cardBorder: 'border-amber-500/15 hover:border-amber-500/35',
      icon: Eye,
      beacon: false,
    },
    COMPLETED: {
      label: 'Completed',
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10 border-emerald-500/25',
      cardBorder: 'border-emerald-500/15 hover:border-emerald-500/35',
      icon: Trophy,
      beacon: false,
    },
    FAILED: {
      label: 'Failed',
      color: 'text-rose-400',
      bgColor: 'bg-rose-500/10 border-rose-500/25',
      cardBorder: 'border-rose-500/15 hover:border-rose-500/35',
      icon: AlertTriangle,
      beacon: false,
    },
    CANCELLED: {
      label: 'Cancelled',
      color: 'text-slate-400',
      bgColor: 'bg-slate-500/10 border-slate-600/25',
      cardBorder: 'border-slate-700/30',
      icon: Users,
      beacon: false,
    },
  };

  // Determine effective status: on-chain takes priority
  const effectiveStatusKey = (() => {
    if (onchainInfo) {
      if (onchainInfo.status === 1) return 'COMPLETED';
      if (onchainInfo.status === 2) return 'FAILED';
    }
    return game.status;
  })();

  const status = statusConfig[effectiveStatusKey] ?? statusConfig['CANCELLED'];
  const StatusIcon = status.icon;

  const formatResponseFormat = (format: 0 | 1) => {
    return format === 0 ? 'YES/NO' : 'UP/DOWN';
  };

  const getParticipantPredictions = () => {
    const yes = game.participants.filter(p => p.prediction).length;
    const no = game.participants.length - yes;
    return { yes, no };
  };

  const { yes, no } = getParticipantPredictions();
  const totalPool = (Number(game.betAmount) * game.participants.length) / 1e18;
  const isHot = game.participants.length >= 4;

  return (
    <Link href={`/battle/${game.gameKey}`} className="block h-full">
      <div
        className={cn(
          'glass-card relative overflow-hidden rounded-xl transition-all duration-300 cursor-pointer group h-full flex flex-col',
          'hover:shadow-lg hover:shadow-brand/5',
          status.cardBorder,
          'battle-card-float',
          status.beacon && 'beacon-blue'
        )}
        style={{ animationDelay: `${index * 0.1}s` }}
      >
        {/* Top accent line */}
        <div className={cn(
          'h-[2px] w-full flex-shrink-0',
          effectiveStatusKey === 'RECRUITING' ? 'bg-gradient-to-r from-blue-500 via-blue-400 to-blue-500' :
          effectiveStatusKey === 'READY' ? 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-500' :
          effectiveStatusKey === 'COMPLETED' ? 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-500' :
          effectiveStatusKey === 'STARTED' ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500' :
          effectiveStatusKey === 'FAILED' ? 'bg-gradient-to-r from-rose-500 via-rose-400 to-rose-500' :
          'bg-slate-700'
        )} />

        <div className="p-5 flex flex-col flex-1">
          {/* Header — single row, no wrap */}
          <div className="flex items-center justify-between mb-3 min-h-[28px]">
            <div className="flex items-center gap-2 overflow-hidden">
              <span className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border flex-shrink-0',
                status.bgColor,
                status.color
              )}>
                <StatusIcon className="w-3 h-3" />
                {status.label}
              </span>
              {isHot && (
                <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-xs font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20 flex-shrink-0">
                  <Flame className="w-3 h-3" />
                  HOT
                </span>
              )}
              {isCreator && (
                <span className="px-2 py-1 rounded-lg text-xs font-bold bg-brand/10 text-brand border border-brand/20 flex-shrink-0">
                  Creator
                </span>
              )}
              {isParticipating && !isCreator && (
                <span className="px-2 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex-shrink-0">
                  Joined
                </span>
              )}
            </div>

            {/* Quick Share Buttons */}
            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex-shrink-0">
              <button
                onClick={handleShareClick}
                className={cn(
                  'p-1.5 rounded-lg transition-all',
                  copied
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-slate-800/60 hover:bg-slate-700/60 text-slate-400 border border-slate-700/50'
                )}
                title={copied ? 'Copied!' : 'Copy Link'}
              >
                {copied ? <CheckCircle className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
              </button>
              {game.status === 'RECRUITING' && (
                <button
                  onClick={handleTwitterShare}
                  className="p-1.5 rounded-lg bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/20 transition-all"
                  title="Share on Twitter"
                >
                  <TwitterIcon className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Prompt — fixed 2-line height */}
          <h3 className="font-bold text-slate-200 mb-3 line-clamp-2 leading-snug min-h-[2.75rem] group-hover:text-brand-light transition-colors duration-200">
            {game.prompt}
          </h3>

          {/* Response Format Badge */}
          <div className="flex items-center gap-2 mb-3">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-brand/10 text-brand border border-brand/20">
              {formatResponseFormat(game.responseFormat)}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              {formatGameKey(game.gameKey)}
            </span>
          </div>

          {/* Prediction Distribution Bar + Odds — always reserve space */}
          <div className="mb-3 space-y-1.5 min-h-[2.5rem]">
            {game.participants.length > 0 ? (
              <>
                <BattlePredictionBar
                  yesCount={yes}
                  noCount={no}
                  responseFormat={game.responseFormat}
                  size="sm"
                  showLabels={false}
                />
                <BattleOddsBadge
                  yesCount={yes}
                  noCount={no}
                  betAmount={Number(game.betAmount) / 1e18}
                  responseFormat={game.responseFormat}
                />
              </>
            ) : (
              <div className="h-6 rounded-full bg-slate-800/30 border border-slate-700/20 flex items-center justify-center">
                <span className="text-[10px] text-slate-600">Awaiting predictions</span>
              </div>
            )}
          </div>

          {/* Game Info Row */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="flex flex-col items-center p-2 rounded-lg bg-slate-900/40 border border-slate-800/30">
              <Coins className="w-3.5 h-3.5 text-amber-400 mb-1" />
              <span className="text-xs font-bold text-slate-300">
                {Number(game.betAmount) / 1e18}
              </span>
              <span className="text-[10px] text-slate-500">TOKAMAK</span>
            </div>
            <div className="flex flex-col items-center p-2 rounded-lg bg-slate-900/40 border border-slate-800/30">
              <Users className="w-3.5 h-3.5 text-blue-400 mb-1" />
              <span className="text-xs font-bold text-slate-300">
                {game.participants.length}
                {game.maxParticipants ? `/${game.maxParticipants}` : ''}
              </span>
              <span className="text-[10px] text-slate-500">Joined</span>
            </div>
            <div className="flex flex-col items-center p-2 rounded-lg bg-slate-900/40 border border-slate-800/30">
              <Trophy className="w-3.5 h-3.5 text-emerald-400 mb-1" />
              <span className="text-xs font-bold text-slate-300">
                {totalPool > 0 ? totalPool.toFixed(0) : '—'}
              </span>
              <span className="text-[10px] text-slate-500">Prize</span>
            </div>
          </div>

          {/* Countdown / Result */}
          <div className="mb-3">
            {onchainInfo?.status === 1 && onchainInfo.result ? (
              <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <Trophy className="w-3 h-3 text-emerald-400" />
                <span className="text-xs font-bold text-emerald-400">Result: {onchainInfo.result}</span>
              </div>
            ) : onchainInfo?.status === 2 ? (
              <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20">
                <AlertTriangle className="w-3 h-3 text-rose-400" />
                <span className="text-xs font-bold text-rose-400">Failed</span>
              </div>
            ) : (
              <BattleCountdown
                executeAt={game.executeAt}
                variant="compact"
              />
            )}
          </div>

          {/* Spacer to push footer to bottom */}
          <div className="flex-1" />

          {/* Bottom: Participants avatars + Creator — pinned to bottom */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-800/50 mt-auto">
            <div className="min-h-[28px] flex items-center">
              {game.participants.length > 0 ? (
                <BattleAvatarStack
                  addresses={game.participants.map(p => p.address)}
                  predictions={game.participants.map(p => p.prediction)}
                  maxShow={4}
                  size="sm"
                />
              ) : (
                <span className="text-xs text-slate-600 italic">Waiting for participants...</span>
              )}
            </div>
            <span className="text-[10px] text-slate-500 font-mono flex-shrink-0">
              by {shortenAddress(game.creator, 4)}
            </span>
          </div>
        </div>

        {/* Hover shimmer overlay */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.02] to-transparent" />
        </div>
      </div>
    </Link>
  );
}
