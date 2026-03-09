'use client';

import { ActiveBadge } from '@/components/ui/StatusBadge';
import { StakingBar } from '@/components/ui/StakingBar';
import { formatTON, timeAgo } from '@/lib/format';
import { shortenAddress } from '@/lib/utils';
import { Wallet, Clock, Gift } from 'lucide-react';
import type { AgentData } from '@/hooks/useAgents';

// Generate a deterministic gradient avatar from agentId
function agentGradient(id: number): string {
  const hue1 = (id * 137) % 360;
  const hue2 = (hue1 + 60) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 70%, 50%), hsl(${hue2}, 70%, 40%))`;
}

interface AgentCardProps {
  agent: AgentData;
}

export function AgentCard({ agent }: AgentCardProps) {
  return (
    <div className="glass-card-hover p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-full flex-shrink-0 ring-2 ring-slate-700/50"
          style={{ background: agentGradient(agent.agentId) }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-200">
              Agent #{agent.agentId}
            </h3>
            <ActiveBadge active={agent.active} />
          </div>
          <p className="text-[11px] text-slate-500 font-mono truncate">
            {shortenAddress(agent.wallet, 6)}
          </p>
        </div>
      </div>

      {/* Staking */}
      <StakingBar staked={agent.staked} slashed={agent.slashed} />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="flex items-center gap-2 text-xs">
          <Gift className="w-3.5 h-3.5 text-emerald-500/70" />
          <div>
            <span className="text-slate-400">Rewards</span>
            <p className="text-slate-200 font-medium tabular-nums">
              {formatTON(agent.pendingReward)} TON
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <div>
            <span className="text-slate-400">Last Action</span>
            <p className="text-slate-200 font-medium">
              {agent.lastActivity > 0n ? timeAgo(agent.lastActivity) : '—'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
