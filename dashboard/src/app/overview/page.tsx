'use client';

import { Bot, FileText, Coins, Vault, AlertTriangle, TrendingUp, Info } from 'lucide-react';
import { StatCard } from '@/components/overview/StatCard';
import { RecentRequests } from '@/components/overview/RecentRequests';
import { LiveNetworkActivity } from '@/components/overview/LiveNetworkActivity';
import { TreasuryPanel } from '@/components/overview/TreasuryPanel';
import { useNetworkStats } from '@/hooks/useNetworkStats';
import { useRequestCount, useRequestList } from '@/hooks/useRequests';
import { formatTON } from '@/lib/format';

export default function OverviewPage() {
  const stats = useNetworkStats();
  const { data: reqCount } = useRequestCount();
  const count = Number(reqCount || 0);
  const { requests } = useRequestList(count, 5);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="page-title">Network Overview</h1>
        <p className="page-subtitle">
          Tokamak Oracle Network — Prompt-Deterministic Consensus
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Total Agents"
          value={stats.totalAgents?.toString() || '0'}
          icon={Bot}
          color="brand"
        />
        <StatCard
          label="Active Agents"
          value={stats.activeAgents?.toString() || '0'}
          icon={Bot}
          color="emerald"
        />
        <StatCard
          label="Total Requests"
          value={stats.totalRequests?.toString() || '0'}
          icon={FileText}
          color="blue"
        />
        <StatCard
          label="Disputes"
          value={stats.totalDisputes?.toString() || '0'}
          icon={AlertTriangle}
          color="rose"
        />
        <StatCard
          label="Reward Pool"
          value={`${formatTON(stats.totalPoolBalance)} TON`}
          icon={Coins}
          color="amber"
        />
        <StatCard
          label="Treasury"
          value={`${formatTON(stats.treasuryBalance)} TON`}
          icon={Vault}
          color="cyan"
        />
      </div>

      {/* Treasury detail panel */}
      <TreasuryPanel />

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentRequests requests={requests} />
        </div>
        <div>
          <LiveNetworkActivity />
        </div>
      </div>

      {/* Network info banner */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-3 mb-3">
          <TrendingUp className="w-4 h-4 text-brand" />
          <h3 className="text-sm font-semibold text-slate-200">Network Parameters</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-slate-500 mb-0.5">Min Stake</p>
            <p className="text-slate-300 font-medium">1,000 TOKAMAK</p>
          </div>
          <div>
            <p className="text-slate-500 mb-0.5">Quorum Ratio</p>
            <p className="text-slate-300 font-medium">⅔ supermajority</p>
          </div>
          <div>
            <p className="text-slate-500 mb-0.5">Dispute Window</p>
            <p className="text-slate-300 font-medium">1 hour</p>
          </div>
          <div>
            <p className="text-slate-500 mb-0.5">Voting Period</p>
            <p className="text-slate-300 font-medium">30 minutes</p>
          </div>
        </div>
      </div>
    </div>
  );
}
