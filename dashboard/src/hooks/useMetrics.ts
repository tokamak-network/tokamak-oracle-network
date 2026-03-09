'use client';

import { useReadContracts } from 'wagmi';
import { contracts } from '@/config/contracts';

export function useMetrics() {
  const { data, isLoading, error } = useReadContracts({
    contracts: [
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'totalRequests',
      },
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'totalFinalized',
      },
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'totalFailed',
      },
    ],
  });

  return {
    totalRequests: Number((data?.[0]?.result as bigint) || 0n),
    totalFinalized: Number((data?.[1]?.result as bigint) || 0n),
    totalFailed: Number((data?.[2]?.result as bigint) || 0n),
    isLoading,
    error,
  };
}
