'use client';

import { useMemo } from 'react';
import { AgentCard } from '@/components/agents/AgentCard';
import { useAgentCount, useAgentDetails } from '@/hooks/useAgents';
import { Bot, Users } from 'lucide-react';

export default function AgentsPage() {
  const { data: totalAgents } = useAgentCount();
  const count = Number(totalAgents || 0);
  const agentIds = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);
  const { agents, isLoading } = useAgentDetails(agentIds);

  const activeCount = agents.filter((a) => a.active).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Agents</h1>
          <p className="page-subtitle">ERC-8004 registered oracle agents</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/60 border border-slate-700/40">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs text-slate-400">
              <span className="text-emerald-400 font-semibold">{activeCount}</span>
              {' / '}
              <span className="text-slate-300 font-semibold">{count}</span>
              {' active'}
            </span>
          </div>
        </div>
      </div>

      {/* Agent grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-card p-5 h-48 animate-pulse">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-slate-800" />
                <div className="space-y-2">
                  <div className="w-24 h-4 rounded bg-slate-800" />
                  <div className="w-32 h-3 rounded bg-slate-800/60" />
                </div>
              </div>
              <div className="w-full h-2 rounded bg-slate-800 mb-4" />
              <div className="grid grid-cols-2 gap-3">
                <div className="w-20 h-8 rounded bg-slate-800/60" />
                <div className="w-20 h-8 rounded bg-slate-800/60" />
              </div>
            </div>
          ))}
        </div>
      ) : agents.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center h-64 text-slate-500">
          <Bot className="w-12 h-12 mb-3 text-slate-700" />
          <p className="text-sm">No agents registered yet</p>
          <p className="text-xs text-slate-600 mt-1">
            Run setup-agents.ts to register agents
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((agent) => (
            <AgentCard key={agent.agentId} agent={agent} />
          ))}
        </div>
      )}
    </div>
  );
}
