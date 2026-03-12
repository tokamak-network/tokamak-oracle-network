'use client';

import { useMemo } from 'react';
import { Eye, Users, Swords } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OffchainBattleGame } from '@/lib/battleStorage';
import { BattleLiveIndicator } from './BattleLiveIndicator';

interface BattleSpectatorBarProps {
  game: OffchainBattleGame;
  isParticipating: boolean;
  /** On-chain battle status (0=InProgress, 1=Completed, 2=Failed) */
  onchainStatus?: number | null;
  className?: string;
}

export function BattleSpectatorBar({ game, isParticipating, onchainStatus, className }: BattleSpectatorBarProps) {
  // Simulate spectator count deterministically from game key
  const spectatorCount = useMemo(() => {
    const seed = parseInt(game.gameKey.slice(2, 10), 16);
    const base = game.participants.length * 2;
    return base + (seed % 8) + 1;
  }, [game.gameKey, game.participants.length]);

  // Activity feed — latest events
  const recentEvents = useMemo(() => {
    const events: { text: string; time: number; type: 'join' | 'start' | 'info' }[] = [];

    // Sort participants by joinedAt
    const sorted = [...game.participants].sort((a, b) => b.joinedAt - a.joinedAt);
    for (const p of sorted.slice(0, 3)) {
      const addr = `${p.address.slice(0, 6)}...${p.address.slice(-4)}`;
      const side = p.prediction
        ? (game.responseFormat === 0 ? 'YES' : 'UP')
        : (game.responseFormat === 0 ? 'NO' : 'DOWN');
      events.push({
        text: `${addr} → ${side} joined`,
        time: p.joinedAt,
        type: 'join',
      });
    }

    if (onchainStatus === 1) {
      events.push({ text: '✅ Game completed — Result finalized', time: Date.now() - 30000, type: 'start' });
    } else if (onchainStatus === 2) {
      events.push({ text: '❌ Game ended in failure', time: Date.now() - 30000, type: 'info' });
    } else if (game.status === 'STARTED') {
      events.push({ text: 'Game started on-chain', time: Date.now() - 60000, type: 'start' });
    }

    return events.sort((a, b) => b.time - a.time).slice(0, 3);
  }, [game]);

  return (
    <div className={cn('glass-card p-4 rounded-xl', className)}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <BattleLiveIndicator status={game.status} onchainStatus={onchainStatus} />

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Eye className="w-3.5 h-3.5" />
            <span className="font-bold text-slate-300">{spectatorCount}</span>
            <span> spectating</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Swords className="w-3.5 h-3.5" />
            <span className="font-bold text-slate-300">{game.participants.length}</span>
            <span> spectating</span>
          </div>
        </div>

        {/* Participation badge */}
        {isParticipating ? (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            ⚔️ In Battle
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800/60 text-slate-400 border border-slate-700/30">
            👁 Spectator Mode
          </span>
        )}
      </div>

      {/* Activity feed */}
      {recentEvents.length > 0 && (
        <div className="space-y-1">
          {recentEvents.map((event, i) => (
            <div
              key={i}
              className={cn(
                'flex items-center gap-2 text-[11px] px-2 py-1 rounded-lg',
                i === 0 ? 'bg-slate-900/40 text-slate-300' : 'text-slate-500',
              )}
            >
              <span className={cn(
                'w-1.5 h-1.5 rounded-full flex-shrink-0',
                event.type === 'join' ? 'bg-blue-400' :
                event.type === 'start' ? 'bg-emerald-400' : 'bg-slate-600',
              )} />
              <span className="truncate">{event.text}</span>
              <span className="ml-auto text-[10px] text-slate-600 whitespace-nowrap">
                {formatTimeAgo(event.time)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatTimeAgo(time: number): string {
  const diff = Math.floor((Date.now() - time) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
