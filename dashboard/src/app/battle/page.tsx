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
  X as TwitterIcon
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useOffchainBattle } from '@/hooks/useOffchainBattle';
import { formatGameKey, generateGameURL } from '@/lib/battleSigning';
import { formatTimestamp } from '@/lib/format';
import { shortenAddress, cn } from '@/lib/utils';
import { OffchainBattleGame } from '@/lib/battleStorage';

export default function BattlePage() {
  const {
    games,
    loading,
    refreshGames,
    isParticipating,
    isCreator
  } = useOffchainBattle();

  const [filter, setFilter] = useState<'all' | 'recruiting' | 'started' | 'my-games'>('all');

  useEffect(() => {
    refreshGames();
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-brand/10 border border-brand/30">
            <Swords className="w-6 h-6 text-brand" />
          </div>
          <div>
            <h1 className="page-title">Oracle Battle</h1>
            <p className="text-slate-400 text-sm">
              예측으로 경쟁하는 오라클 게임
            </p>
          </div>
        </div>

        <Link
          href="/battle/create"
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          새 게임 만들기
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/50 border border-slate-800/50 w-fit">
        {[
          { key: 'all', label: '전체' },
          { key: 'recruiting', label: '모집중' },
          { key: 'started', label: '진행중' },
          { key: 'my-games', label: '내 게임' },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key as any)}
            className={cn(
              'px-3 py-1.5 rounded-md text-sm font-medium transition-all',
              filter === key
                ? 'bg-brand/20 text-brand border border-brand/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Games Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="glass-card p-5 animate-pulse">
              <div className="space-y-3">
                <div className="h-4 bg-slate-700 rounded w-3/4" />
                <div className="h-3 bg-slate-800 rounded w-1/2" />
                <div className="flex justify-between">
                  <div className="h-3 bg-slate-800 rounded w-1/4" />
                  <div className="h-3 bg-slate-800 rounded w-1/4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="glass-card p-8 text-center">
          <Swords className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-300 mb-2">
            {filter === 'recruiting' ? '모집중인 게임이 없습니다' :
             filter === 'started' ? '진행중인 게임이 없습니다' :
             filter === 'my-games' ? '참여한 게임이 없습니다' :
             '게임이 없습니다'}
          </h3>
          <p className="text-slate-500 mb-4">
            새로운 오라클 배틀 게임을 만들어 보세요!
          </p>
          <Link
            href="/battle/create"
            className="btn-primary inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            게임 만들기
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGames.map((game) => (
            <BattleGameCard
              key={game.gameKey}
              game={game}
              isParticipating={isParticipating(game.gameKey)}
              isCreator={isCreator(game.gameKey)}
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
}

function BattleGameCard({ game, isParticipating, isCreator }: BattleGameCardProps) {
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
    const text = encodeURIComponent(`🎯 Oracle Battle!\n\n"${game.prompt}"\n\n💰 ${Number(game.betAmount) / 1e18} TON\n\n${gameURL}`);
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };
  const statusConfig = {
    RECRUITING: {
      label: '모집중',
      color: 'text-blue-400 border-blue-400/20 bg-blue-500/10',
      icon: Users
    },
    READY: {
      label: '시작 가능',
      color: 'text-emerald-400 border-emerald-400/20 bg-emerald-500/10',
      icon: Play
    },
    STARTED: {
      label: '진행중',
      color: 'text-amber-400 border-amber-400/20 bg-amber-500/10',
      icon: Eye
    },
    CANCELLED: {
      label: '취소됨',
      color: 'text-slate-400 border-slate-600/20 bg-slate-500/10',
      icon: Users
    },
  };

  const status = statusConfig[game.status];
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

  return (
    <Link href={`/battle/${game.gameKey}`}>
      <div className="glass-card p-5 hover:bg-slate-800/30 transition-all duration-200 cursor-pointer group">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className={cn(
              'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium border',
              status.color
            )}>
              <StatusIcon className="w-3 h-3" />
              {status.label}
            </span>
            {isCreator && (
              <span className="px-2 py-1 rounded-md text-xs font-medium bg-brand/10 text-brand border border-brand/20">
                생성자
              </span>
            )}
            {isParticipating && !isCreator && (
              <span className="px-2 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                참여중
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-mono">
              {formatGameKey(game.gameKey)}
            </span>

            {/* Quick Share Buttons */}
            <div className="flex items-center gap-1">
              <button
                onClick={handleShareClick}
                className={cn(
                  'p-1.5 rounded-md transition-all opacity-0 group-hover:opacity-100',
                  copied
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 border border-slate-700/50'
                )}
                title={copied ? '복사됨!' : '링크 복사'}
              >
                {copied ? <CheckCircle className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
              </button>

              {game.status === 'RECRUITING' && (
                <button
                  onClick={handleTwitterShare}
                  className="p-1.5 rounded-md bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/20 transition-all opacity-0 group-hover:opacity-100"
                  title="Twitter에 공유"
                >
                  <TwitterIcon className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Prompt */}
        <h3 className="font-semibold text-slate-200 mb-2 line-clamp-2 group-hover:text-brand transition-colors">
          {game.prompt}
        </h3>

        {/* Game Details */}
        <div className="space-y-2 text-xs text-slate-400">
          <div className="flex justify-between">
            <span>응답 형식:</span>
            <span className="text-slate-300 font-medium">
              {formatResponseFormat(game.responseFormat)}
            </span>
          </div>

          <div className="flex justify-between">
            <span>베팅 금액:</span>
            <span className="text-slate-300 font-medium">
              {Number(game.betAmount) / 1e18} TON
            </span>
          </div>

          <div className="flex justify-between">
            <span>실행 시간:</span>
            <span className="text-slate-300 font-medium">
              {formatTimestamp(game.executeAt)}
            </span>
          </div>

          <div className="flex justify-between">
            <span>참여자:</span>
            <span className="text-slate-300 font-medium">
              {game.participants.length}명
              {game.maxParticipants && ` / ${game.maxParticipants}명`}
            </span>
          </div>
        </div>

        {/* Prediction Distribution */}
        {game.participants.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-800/50">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-emerald-400" />
                <span className="text-slate-400">
                  {game.responseFormat === 0 ? 'YES' : 'UP'}: {yes}명
                </span>
              </div>
              <div className="flex items-center gap-1">
                <TrendingDown className="w-3 h-3 text-rose-400" />
                <span className="text-slate-400">
                  {game.responseFormat === 0 ? 'NO' : 'DOWN'}: {no}명
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Creator */}
        <div className="mt-3 pt-3 border-t border-slate-800/50">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">생성자:</span>
            <span className="text-slate-400 font-mono">
              {shortenAddress(game.creator, 6)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}