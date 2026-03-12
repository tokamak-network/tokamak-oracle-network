'use client';

import { useEffect, useState, useMemo } from 'react';
import { Trophy, XCircle, Sparkles, PartyPopper } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BattleResultOverlayProps {
  result: 'win' | 'lose' | null;
  rewardAmount?: number; // in TOKAMAK
  onClose?: () => void;
}

export function BattleResultOverlay({ result, rewardAmount, onClose }: BattleResultOverlayProps) {
  const [show, setShow] = useState(false);
  const [confettiPieces, setConfettiPieces] = useState<ConfettiPiece[]>([]);

  useEffect(() => {
    if (result) {
      setTimeout(() => setShow(true), 100);

      if (result === 'win') {
        // Generate confetti
        const pieces: ConfettiPiece[] = Array.from({ length: 50 }, (_, i) => ({
          id: i,
          left: Math.random() * 100,
          delay: Math.random() * 2,
          duration: 2 + Math.random() * 2,
          color: ['#7c3aed', '#06b6d4', '#f59e0b', '#10b981', '#ec4899', '#3b82f6'][i % 6],
          size: 4 + Math.random() * 8,
          rotation: Math.random() * 360,
        }));
        setConfettiPieces(pieces);
      }
    }
  }, [result]);

  if (!result) return null;

  return (
    <div className={cn(
      'fixed inset-0 z-50 flex items-center justify-center transition-all duration-500',
      show ? 'bg-black/60 backdrop-blur-sm' : 'bg-black/0'
    )}>
      {/* Confetti for win */}
      {result === 'win' && confettiPieces.map(piece => (
        <div
          key={piece.id}
          className="absolute top-0 pointer-events-none"
          style={{
            left: `${piece.left}%`,
            width: piece.size,
            height: piece.size,
            backgroundColor: piece.color,
            borderRadius: piece.size > 8 ? '50%' : '2px',
            animation: `confetti-fall ${piece.duration}s linear ${piece.delay}s forwards`,
            transform: `rotate(${piece.rotation}deg)`,
          }}
        />
      ))}

      {/* Result Card */}
      <div className={cn(
        'relative max-w-md w-full mx-4 rounded-2xl p-8 text-center transition-all duration-500',
        show ? 'scale-100 opacity-100' : 'scale-75 opacity-0',
        result === 'win'
          ? 'bg-gradient-to-b from-amber-950/90 to-slate-900/95 border border-amber-500/30'
          : 'bg-gradient-to-b from-slate-800/90 to-slate-900/95 border border-slate-600/30'
      )}>
        {/* Glow */}
        {result === 'win' && (
          <div className="absolute inset-0 rounded-2xl battle-glow-amber pointer-events-none" />
        )}

        {/* Icon */}
        <div className={cn(
          'mx-auto mb-4 p-4 rounded-full w-fit',
          result === 'win'
            ? 'bg-amber-500/20 border border-amber-500/30'
            : 'bg-slate-700/50 border border-slate-600/30'
        )}>
          {result === 'win' ? (
            <Trophy className="w-12 h-12 text-amber-400 animate-battle-entrance" />
          ) : (
            <XCircle className="w-12 h-12 text-slate-400 animate-battle-entrance" />
          )}
        </div>

        {/* Title */}
        <h2 className={cn(
          'text-3xl font-black mb-2 animate-battle-entrance',
          result === 'win'
            ? 'text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.4)]'
            : 'text-slate-300'
        )}>
          {result === 'win' ? '🎉 Victory!' : 'Defeat'}
        </h2>

        <p className={cn(
          'text-sm mb-6',
          result === 'win' ? 'text-amber-200/70' : 'text-slate-400'
        )}>
          {result === 'win'
            ? 'Your prediction was correct!'
            : 'Unfortunately, your prediction was wrong this time.'
          }
        </p>

        {/* Reward */}
        {result === 'win' && rewardAmount && (
          <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-amber-400 animate-vs-pulse" />
              <span className="text-sm text-amber-300/70">Earned Reward</span>
            </div>
            <p className="text-3xl font-black text-amber-400">
              {rewardAmount.toFixed(1)}
              <span className="text-lg ml-1.5 font-medium text-amber-500/70">TOKAMAK</span>
            </p>
          </div>
        )}

        {/* Close */}
        <button
          onClick={() => {
            setShow(false);
            setTimeout(() => onClose?.(), 300);
          }}
          className={cn(
            'w-full py-3 rounded-xl font-bold transition-all',
            result === 'win'
              ? 'bg-gradient-brand text-white hover:opacity-90'
              : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
          )}
        >
          {result === 'win' ? 'Check Rewards' : 'OK'}
        </button>
      </div>
    </div>
  );
}

interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  duration: number;
  color: string;
  size: number;
  rotation: number;
}
