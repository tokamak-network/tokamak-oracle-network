'use client';

import { Vault, Coins, Info, Landmark, Swords } from 'lucide-react';
import { useReadContracts } from 'wagmi';
import { contracts } from '@/config/contracts';
import { formatTON } from '@/lib/format';
import { cn } from '@/lib/utils';

export function TreasuryPanel() {
  const { data, isLoading } = useReadContracts({
    contracts: [
      // RewardPool: pendingTreasuryReward (total treasury balance)
      {
        address: contracts.rewardPool.address,
        abi: contracts.rewardPool.abi,
        functionName: 'pendingTreasuryReward',
      },
      // RewardPool: totalPoolBalance (total pool balance including agent rewards)
      {
        address: contracts.rewardPool.address,
        abi: contracts.rewardPool.abi,
        functionName: 'totalPoolBalance',
      },
      // MockTON: balanceOf(RewardPool) — actual token balance
      {
        address: contracts.mockTON.address,
        abi: contracts.mockTON.abi,
        functionName: 'balanceOf',
        args: [contracts.rewardPool.address],
      },
      // MockTON: balanceOf(OracleBattle) — escrowed in battle games
      {
        address: contracts.mockTON.address,
        abi: contracts.mockTON.abi,
        functionName: 'balanceOf',
        args: [contracts.oracleBattle.address],
      },
      // MockTON: totalSupply
      {
        address: contracts.mockTON.address,
        abi: contracts.mockTON.abi,
        functionName: 'totalSupply',
      },
    ],
  });

  const treasuryBalance = data?.[0]?.result as bigint | undefined;
  const totalPoolBalance = data?.[1]?.result as bigint | undefined;
  const rewardPoolTokenBalance = data?.[2]?.result as bigint | undefined;
  const battleEscrowBalance = data?.[3]?.result as bigint | undefined;
  const totalSupply = data?.[4]?.result as bigint | undefined;

  const items = [
    {
      label: 'Treasury Balance',
      value: treasuryBalance,
      icon: Vault,
      color: 'text-brand-cyan',
      bg: 'bg-brand-cyan/10 border-brand-cyan/20',
      description: 'Oracle request fee + Battle treasury fee (10%)',
    },
    {
      label: 'Reward Pool Balance',
      value: totalPoolBalance,
      icon: Coins,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/20',
      description: 'Agent rewards + Treasury total',
    },
    {
      label: 'RewardPool Token Holdings',
      value: rewardPoolTokenBalance,
      icon: Landmark,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/20',
      description: 'Actual TOKAMAK balance of RewardPool contract',
    },
    {
      label: 'Battle Escrow',
      value: battleEscrowBalance,
      icon: Swords,
      color: 'text-rose-400',
      bg: 'bg-rose-500/10 border-rose-500/20',
      description: 'TOKAMAK locked in active Battle games',
    },
  ];

  return (
    <div className="glass-card p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-lg bg-brand-cyan/10 border border-brand-cyan/20">
          <Vault className="w-5 h-5 text-brand-cyan" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-200">Treasury & Token Balances</h3>
          <p className="text-[11px] text-slate-500">TOKAMAK token distribution</p>
        </div>
        {totalSupply && (
          <span className="ml-auto text-[11px] text-slate-600 font-mono">
            Total Supply: {formatTON(totalSupply, 0)} TOKAMAK
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => (
          <div
            key={item.label}
            className="p-4 rounded-xl border border-slate-800/50 bg-slate-900/30 hover:bg-slate-900/50 transition-colors"
          >
            <div className="flex items-center gap-2 mb-3">
              <div className={cn('p-1.5 rounded-lg border', item.bg)}>
                <item.icon className={cn('w-3.5 h-3.5', item.color)} />
              </div>
              <span className="text-xs font-semibold text-slate-400">{item.label}</span>
            </div>
            <p className={cn('text-2xl font-black tabular-nums tracking-tight', item.color)}>
              {isLoading ? (
                <span className="inline-block w-20 h-7 rounded bg-slate-800 animate-pulse" />
              ) : (
                <>{formatTON(item.value, 1)}</>
              )}
            </p>
            <p className="text-[10px] text-slate-600 mt-1.5 font-medium">TOKAMAK</p>
            <p className="text-[10px] text-slate-600 mt-1">{item.description}</p>
          </div>
        ))}
      </div>

      {/* Oracle fee notice */}
      <div className="mt-4 p-3 rounded-xl border border-amber-500/10 bg-amber-500/5">
        <div className="flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
          <div className="text-[11px] text-slate-500 leading-relaxed">
            <p>
              The <span className="text-amber-400 font-bold">Oracle Registration Fee (10 TOKAMAK)</span> is
              sent to the treasury when creating an oracle request.
            </p>
            <p className="mt-1">
              For Battle games, this fee is <span className="text-slate-400 font-semibold">deducted from participant bets</span>,
              and from the remaining amount, 10% treasury fee is subtracted. The rest is distributed as prize money.
            </p>
            <p className="mt-1 text-slate-600">
              e.g.) 2 × 100 TOKAMAK bet → 10 TOKAMAK oracle fee deducted → 190 TOKAMAK × 90% = <span className="text-emerald-400 font-bold">171 TOKAMAK prize</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
