'use client';

import { useReadContracts } from 'wagmi';
import { contracts } from '@/config/contracts';

export function useNetworkStats() {
  const { data, isLoading, error } = useReadContracts({
    contracts: [
      {
        address: contracts.identityRegistry.address,
        abi: contracts.identityRegistry.abi,
        functionName: 'totalAgents',
      },
      {
        address: contracts.stakingManager.address,
        abi: contracts.stakingManager.abi,
        functionName: 'activeAgentCount',
      },
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'requestCount',
      },
      {
        address: contracts.rewardPool.address,
        abi: contracts.rewardPool.abi,
        functionName: 'totalPoolBalance',
      },
      {
        address: contracts.rewardPool.address,
        abi: contracts.rewardPool.abi,
        functionName: 'pendingTreasuryReward',
      },
      {
        address: contracts.disputeResolution.address,
        abi: contracts.disputeResolution.abi,
        functionName: 'disputeCount',
      },
    ],
  });

  return {
    totalAgents: data?.[0]?.result as bigint | undefined,
    activeAgents: data?.[1]?.result as bigint | undefined,
    totalRequests: data?.[2]?.result as bigint | undefined,
    totalPoolBalance: data?.[3]?.result as bigint | undefined,
    treasuryBalance: data?.[4]?.result as bigint | undefined,
    totalDisputes: data?.[5]?.result as bigint | undefined,
    isLoading,
    error,
  };
}
