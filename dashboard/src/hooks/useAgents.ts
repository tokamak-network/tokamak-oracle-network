'use client';

import { useMemo } from 'react';
import { useReadContract, useReadContracts } from 'wagmi';
import { contracts } from '@/config/contracts';

export interface AgentData {
  agentId: number;
  owner: string;
  wallet: string;
  uri: string;
  staked: bigint;
  slashed: bigint;
  active: boolean;
  pendingReward: bigint;
  lastActivity: bigint;
}

export function useAgentCount() {
  return useReadContract({
    address: contracts.identityRegistry.address,
    abi: contracts.identityRegistry.abi,
    functionName: 'totalAgents',
  });
}

export function useAgentDetails(agentIds: number[]) {
  // Build multicall contracts array
  const callContracts = useMemo(() => 
    agentIds.flatMap((id) => [
      {
        address: contracts.identityRegistry.address,
        abi: contracts.identityRegistry.abi,
        functionName: 'ownerOf' as const,
        args: [BigInt(id)],
      },
      {
        address: contracts.identityRegistry.address,
        abi: contracts.identityRegistry.abi,
        functionName: 'getAgentWallet' as const,
        args: [BigInt(id)],
      },
      {
        address: contracts.identityRegistry.address,
        abi: contracts.identityRegistry.abi,
        functionName: 'tokenURI' as const,
        args: [BigInt(id)],
      },
      {
        address: contracts.stakingManager.address,
        abi: contracts.stakingManager.abi,
        functionName: 'getStake' as const,
        args: [BigInt(id)],
      },
      {
        address: contracts.rewardPool.address,
        abi: contracts.rewardPool.abi,
        functionName: 'pendingReward' as const,
        args: [BigInt(id)],
      },
      {
        address: contracts.livenessMonitor.address,
        abi: contracts.livenessMonitor.abi,
        functionName: 'getLastActivity' as const,
        args: [BigInt(id)],
      },
    ]), 
  [agentIds]);

  const { data, isLoading, error } = useReadContracts({ 
    contracts: callContracts,
    query: {
      enabled: agentIds.length > 0
    }
  });

  const agents: AgentData[] = useMemo(() => {
    if (!data) return [];
    
    return agentIds.map((id, i) => {
      const base = i * 6;
      const stakeData = data?.[base + 3]?.result as [bigint, bigint, boolean] | undefined;
      return {
        agentId: id,
        owner: (data?.[base]?.result as string) || '',
        wallet: (data?.[base + 1]?.result as string) || '',
        uri: (data?.[base + 2]?.result as string) || '',
        staked: stakeData?.[0] || 0n,
        slashed: stakeData?.[1] || 0n,
        active: stakeData?.[2] || false,
        pendingReward: (data?.[base + 4]?.result as bigint) || 0n,
        lastActivity: (data?.[base + 5]?.result as bigint) || 0n,
      };
    });
  }, [data, agentIds]);

  return { agents, isLoading, error };
}
