'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { formatEther } from 'viem';
import type { AgentData } from '@/hooks/useAgents';

interface StakingChartProps {
  agents: AgentData[];
}

const COLORS_ACTIVE = ['#8b5cf6', '#7c3aed', '#6d28d9', '#a78bfa', '#818cf8'];
const COLOR_INACTIVE = '#475569';

export function StakingChart({ agents }: StakingChartProps) {
  const chartData = agents.map((a) => ({
    name: `#${a.agentId}`,
    staked: Number(formatEther(a.staked)),
    slashed: Number(formatEther(a.slashed)),
    active: a.active,
  }));

  return (
    <div className="glass-card p-5">
      <h3 className="text-sm font-semibold text-slate-200 mb-4">Staking Distribution</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} barGap={4}>
            <XAxis
              dataKey="name"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              axisLine={{ stroke: '#1e293b' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v}`}
            />
            <Tooltip
              contentStyle={{
                background: 'rgba(15, 15, 25, 0.95)',
                border: '1px solid rgba(100, 116, 139, 0.2)',
                borderRadius: 8,
                fontSize: 12,
                color: '#e2e8f0',
              }}
              formatter={(value: number, name: string) => [
                `${value.toLocaleString()} TOKAMAK`,
                name === 'staked' ? 'Staked' : 'Slashed',
              ]}
            />
            <Bar dataKey="staked" radius={[4, 4, 0, 0]} maxBarSize={40}>
              {chartData.map((entry, index) => (
                <Cell
                  key={`staked-${index}`}
                  fill={entry.active ? COLORS_ACTIVE[index % COLORS_ACTIVE.length] : COLOR_INACTIVE}
                />
              ))}
            </Bar>
            <Bar dataKey="slashed" radius={[4, 4, 0, 0]} maxBarSize={40}>
              {chartData.map((_, index) => (
                <Cell key={`slashed-${index}`} fill="#ef444480" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
