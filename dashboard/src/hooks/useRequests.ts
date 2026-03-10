'use client';

import { useMemo } from 'react';
import { useReadContract, useReadContracts } from 'wagmi';
import { contracts } from '@/config/contracts';

export interface RequestData {
  requestId: number;
  requester: string;
  queryHash: string;
  queryURI: string;
  quorumRequired: number;
  createdAt: bigint;
  startTime: bigint;
  deadline: bigint;
  disputeWindow: bigint;
  status: number;
  /** ABI-encoded result bytes (hex). Only present when status >= 1. */
  result: string;
  /** Agent ID that submitted the result. */
  submitterAgentId: number;
}

export function useRequestCount() {
  return useReadContract({
    address: contracts.oracleRequestManager.address,
    abi: contracts.oracleRequestManager.abi,
    functionName: 'requestCount',
  });
}

export function useRequestList(count: number, limit?: number) {
  const ids = useMemo(() => {
    const total = Number(count || 0);
    const start = limit ? Math.max(0, total - limit) : 0;
    return Array.from({ length: total - start }, (_, i) => start + i);
  }, [count, limit]);

  const callContracts = useMemo(() => [
    // getRequest for each id
    ...ids.map((id) => ({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'getRequest' as const,
      args: [BigInt(id)],
    })),
    // getSubmittedResult for each id
    ...ids.map((id) => ({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'getSubmittedResult' as const,
      args: [BigInt(id)],
    })),
  ], [ids]);

  const { data, isLoading, error } = useReadContracts({ 
    contracts: callContracts,
    query: {
      enabled: ids.length > 0
    }
  });

  const requests: RequestData[] = useMemo(() => {
    if (!data) return [];
    
    const len = ids.length;
    return ids.map((id, i) => {
      const r = data?.[i]?.result as any;
      const submitted = data?.[len + i]?.result as any;
      if (!r) {
        return {
          requestId: id,
          requester: '',
          queryHash: '',
          queryURI: '',
          quorumRequired: 0,
          createdAt: 0n,
          startTime: 0n,
          deadline: 0n,
          disputeWindow: 0n,
          status: 0,
          result: '',
          submitterAgentId: 0,
        };
      }
      return {
        requestId: Number(r.requestId ?? id),
        requester: r.requester || '',
        queryHash: r.queryHash || '',
        queryURI: r.queryURI || '',
        quorumRequired: Number(r.quorumRequired || 0),
        createdAt: r.createdAt || 0n,
        startTime: r.startTime || 0n,
        deadline: r.deadline || 0n,
        disputeWindow: r.disputeWindow || 0n,
        status: Number(r.status ?? 0),
        result: submitted?.[1] || '',
        submitterAgentId: Number(submitted?.[2] || 0),
      };
    });
  }, [data, ids]);

  return { requests, isLoading, error };
}
