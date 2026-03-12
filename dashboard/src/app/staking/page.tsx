'use client';

import { useMemo } from 'react';
import { Coins, TrendingDown, TrendingUp, Shield } from 'lucide-react';
import { StatCard } from '@/components/overview/StatCard';
import { StakingChart } from '@/components/staking/StakingChart';
import { StakingBar } from '@/components/ui/StakingBar';
import { ActiveBadge } from '@/components/ui/StatusBadge';
import { useAgentCount, useAgentDetails } from '@/hooks/useAgents';
import { useNetworkStats } from '@/hooks/useNetworkStats';
import { formatTON } from '@/lib/format';
import { formatEther } from 'viem';
import { shortenAddress } from '@/lib/utils';

export default function StakingPage() {
  const { data: totalAgents } = useAgentCount();
  const count = Number(totalAgents || 0);
  const agentIds = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);
  const { agents, isLoading } = useAgentDetails(agentIds);
  const stats = useNetworkStats();

  const totalStaked = agents.reduce((sum, a) => sum + a.staked, 0n);
  const totalSlashed = agents.reduce((sum, a) => sum + a.slashed, 0n);
  const totalRewards = agents.reduce((sum, a) => sum + a.pendingReward, 0n);
  const activeCount = agents.filter((a) => a.active).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="page-title">Staking Overview</h1>
        <p className="page-subtitle">Token staking, slashing, and reward distribution</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Staked"
          value={`${formatTON(totalStaked)} TOKAMAK`}
          icon={Coins}
          color="brand"
        />
        <StatCard
          label="Total Slashed"
          value={`${formatTON(totalSlashed)} TOKAMAK`}
          icon={TrendingDown}
          color="rose"
        />
        <StatCard
          label="Pending Rewards"
          value={`${formatTON(totalRewards)} TOKAMAK`}
          icon={TrendingUp}
          color="emerald"
        />
        <StatCard
          label="Reward Pool"
          value={`${formatTON(stats.totalPoolBalance)} TOKAMAK`}
          icon={Shield}
          color="cyan"
        />
      </div>

      {/* Chart */}
      {!isLoading && agents.length > 0 && <StakingChart agents={agents} />}

      {/* Agent staking table */}
      <div className="glass-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-700/30">
          <h3 className="text-sm font-semibold text-slate-200">Agent Staking Details</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700/30">
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Agent</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Wallet</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-64">Staking</th>
              <th className="px-5 py-3 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Staked</th>
              <th className="px-5 py-3 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Slashed</th>
              <th className="px-5 py-3 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Rewards</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td colSpan={7} className="px-5 py-4">
                    <div className="w-full h-4 rounded bg-slate-800/60" />
                  </td>
                </tr>
              ))
            ) : (
              agents.map((agent) => (
                <tr key={agent.agentId} className="hover:bg-slate-800/20 transition-colors">
                  <td className="px-5 py-3.5">
                    <span className="text-sm font-medium text-slate-300">
                      Agent #{agent.agentId}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs font-mono text-slate-400">
                      {shortenAddress(agent.wallet, 6)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <ActiveBadge active={agent.active} />
                  </td>
                  <td className="px-5 py-3.5">
                    <StakingBar
                      staked={agent.staked}
                      slashed={agent.slashed}
                      showLabel={false}
                    />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-sm text-slate-200 font-medium tabular-nums">
                      {formatTON(agent.staked)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-sm text-rose-400/80 tabular-nums">
                      {agent.slashed > 0n ? `-${formatTON(agent.slashed)}` : '—'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-sm text-emerald-400 tabular-nums">
                      {agent.pendingReward > 0n ? formatTON(agent.pendingReward) : '—'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
