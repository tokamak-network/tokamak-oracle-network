'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { User, Cpu, Wifi } from 'lucide-react';

interface AgentNetworkPulseProps {
  participants: number[];
  quorumRequired: number;
  totalAgents?: number;
  active?: boolean;
}

export function AgentNetworkPulse({
  participants,
  quorumRequired,
  totalAgents = 5,
  active = false,
}: AgentNetworkPulseProps) {
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => {
      setPulse((p) => (p + 1) % 100);
    }, 1000);
    return () => clearInterval(interval);
  }, [active]);

  return (
    <div className="relative glass-card p-6 overflow-hidden">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Wifi className={cn("w-4 h-4", active ? "text-brand animate-pulse" : "text-slate-500")} />
          <h3 className="text-sm font-semibold text-slate-200">P2P Consensus Network</h3>
        </div>
        <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
          {participants.length} / {quorumRequired} Quorum Reached
        </div>
      </div>

      <div className="relative h-40 flex items-center justify-center">
        {/* Background Network Lines (Static) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20">
          <defs>
            <linearGradient id="line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="transparent" />
              <stop offset="50%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>
          {[...Array(totalAgents)].map((_, i) => (
            <line
              key={`line-${i}`}
              x1="50%"
              y1="50%"
              x2={`${50 + 40 * Math.cos((2 * Math.PI * i) / totalAgents)}%`}
              y2={`${50 + 40 * Math.sin((2 * Math.PI * i) / totalAgents)}%`}
              stroke="currentColor"
              strokeWidth="1"
              className="text-slate-700"
            />
          ))}
          {/* Circular connecting lines */}
          <circle
            cx="50%"
            cy="50%"
            r="40%"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-slate-800"
            strokeDasharray="4 4"
          />
        </svg>

        {/* Pulsing data waves when active */}
        {active && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-24 h-24 rounded-full border border-brand/30 animate-ping opacity-20" />
            <div className="w-48 h-48 rounded-full border border-brand/10 animate-ping opacity-10" style={{ animationDelay: '1s' }} />
          </div>
        )}

        {/* Central Hub */}
        <div className="relative z-10 w-12 h-12 rounded-full bg-slate-900 border-2 border-slate-700 flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.5)]">
          <Cpu className={cn("w-6 h-6", active ? "text-brand" : "text-slate-600")} />
          {active && (
            <div className="absolute inset-0 rounded-full border border-brand animate-pulse shadow-[0_0_15px_rgba(124,58,237,0.5)]" />
          )}
        </div>

        {/* Agent Nodes */}
        {[...Array(totalAgents)].map((_, i) => {
          const agentId = i;
          const isParticipant = participants.includes(agentId);
          const angle = (2 * Math.PI * i) / totalAgents;
          const x = 50 + 40 * Math.cos(angle);
          const y = 50 + 40 * Math.sin(angle);

          return (
            <div
              key={agentId}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-700"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <div className="flex flex-col items-center gap-1">
                <div
                  className={cn(
                    "w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all duration-500",
                    isParticipant
                      ? "bg-brand/20 border-brand text-brand shadow-[0_0_10px_rgba(124,58,237,0.4)]"
                      : active 
                        ? "bg-slate-800 border-slate-700 text-slate-500 animate-pulse"
                        : "bg-slate-900 border-slate-800 text-slate-700"
                  )}
                >
                  <User className="w-4 h-4" />
                </div>
                <span className={cn(
                  "text-[9px] font-bold",
                  isParticipant ? "text-brand-light" : "text-slate-600"
                )}>
                  Agent #{agentId}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Consensus Bar */}
      <div className="mt-8 space-y-2">
        <div className="flex justify-between text-[10px]">
          <span className="text-slate-500">Progress to Consensus</span>
          <span className={cn("font-medium", participants.length >= quorumRequired ? "text-emerald-400" : "text-brand")}>
            {Math.min(100, Math.round((participants.length / quorumRequired) * 100))}%
          </span>
        </div>
        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full transition-all duration-1000 ease-out",
              participants.length >= quorumRequired ? "bg-emerald-500" : "bg-brand"
            )}
            style={{ width: `${(participants.length / quorumRequired) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
