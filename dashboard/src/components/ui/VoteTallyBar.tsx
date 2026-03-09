'use client';

import { cn } from '@/lib/utils';

interface VoteTallyBarProps {
  forOriginal: number;
  forChallenger: number;
  totalEligible: number;
}

export function VoteTallyBar({ forOriginal, forChallenger, totalEligible }: VoteTallyBarProps) {
  const totalVotes = forOriginal + forChallenger;
  const originalPct = totalVotes > 0 ? (forOriginal / totalVotes) * 100 : 50;
  const challengerPct = totalVotes > 0 ? (forChallenger / totalVotes) * 100 : 50;
  const participationPct = totalEligible > 0 ? (totalVotes / totalEligible) * 100 : 0;

  return (
    <div className="space-y-3">
      {/* Vote bar */}
      <div className="relative h-8 rounded-lg overflow-hidden bg-slate-800/60 border border-slate-700/30">
        {/* Original side */}
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-600 to-blue-500 transition-all duration-700 ease-out flex items-center justify-start pl-2"
          style={{ width: `${originalPct}%` }}
        >
          {originalPct > 15 && (
            <span className="text-[11px] font-bold text-white whitespace-nowrap">
              {forOriginal} ({originalPct.toFixed(0)}%)
            </span>
          )}
        </div>
        {/* Challenger side */}
        <div
          className="absolute inset-y-0 right-0 bg-gradient-to-l from-rose-600 to-rose-500 transition-all duration-700 ease-out flex items-center justify-end pr-2"
          style={{ width: `${challengerPct}%` }}
        >
          {challengerPct > 15 && (
            <span className="text-[11px] font-bold text-white whitespace-nowrap">
              ({challengerPct.toFixed(0)}%) {forChallenger}
            </span>
          )}
        </div>
        {/* Center divider */}
        {totalVotes > 0 && (
          <div
            className="absolute inset-y-0 w-0.5 bg-white/30"
            style={{ left: `${originalPct}%` }}
          />
        )}
      </div>

      {/* Labels */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-blue-400 font-medium">Original</span>
          <span className="text-slate-500">· {forOriginal} votes</span>
        </div>
        <div className="text-slate-500">
          Participation: {participationPct.toFixed(0)}% ({totalVotes}/{totalEligible})
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">{forChallenger} votes ·</span>
          <span className="text-rose-400 font-medium">Challenger</span>
          <div className="w-2 h-2 rounded-full bg-rose-500" />
        </div>
      </div>
    </div>
  );
}
