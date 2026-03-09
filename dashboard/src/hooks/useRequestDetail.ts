'use client';

import { useMemo } from 'react';
import { useReadContracts, useAccount } from 'wagmi';
import { contracts } from '@/config/contracts';

export interface HistoricalResult {
  sequenceNumber: number;
  resultHash: string;
  result: string;
  submitterAgentId: number;
  disputeDeadline: bigint;
  participantAgentIds: number[];
}

export interface RequestDetailData {
  // Request
  requestId: number;
  requester: string;
  queryHash: string;
  queryURI: string;
  quorumRequired: number;
  createdAt: bigint;
  startTime: bigint;
  deadline: bigint;
  disputeWindow: bigint;
  interval: bigint;
  status: number;
  subscribers: string[];
  isSubscribed: boolean;
  // Submitted result
  resultHash: string;
  result: string;
  submitterAgentId: number;
  disputeDeadline: bigint;
  // Participants
  participants: number[];
  // Dispute
  disputeId: number;
  dispute: {
    challengerAgentId: number;
    originalResultHash: string;
    challengerResultHash: string;
    votingDeadline: bigint;
    status: number;
  } | null;
  voteTally: {
    forOriginal: number;
    forChallenger: number;
    totalEligible: number;
  } | null;
  // Periodical oracle
  sequenceNumber: number;
  historicalResults: HistoricalResult[];
}

export function useRequestDetail(requestId: number) {
  const { address } = useAccount();
  const { data, isLoading, error } = useReadContracts({
    contracts: [
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'getRequest',
        args: [BigInt(requestId)],
      },
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'getSubmittedResult',
        args: [BigInt(requestId)],
      },
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'getParticipants',
        args: [BigInt(requestId)],
      },
      {
        address: contracts.disputeResolution.address,
        abi: contracts.disputeResolution.abi,
        functionName: 'getDisputeByRequest',
        args: [BigInt(requestId)],
      },
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'getSubscribers',
        args: [BigInt(requestId)],
      },
      {
        address: contracts.oracleRequestManager.address,
        abi: contracts.oracleRequestManager.abi,
        functionName: 'getSequenceNumber',
        args: [BigInt(requestId)],
      },
    ],
  });

  const disputeId = data?.[3]?.result as bigint | undefined;
  const hasDispute = disputeId !== undefined && disputeId > 0n;
  const sequenceNumber = Number(data?.[5]?.result ?? 0);

  const { data: disputeData } = useReadContracts({
    contracts: hasDispute
      ? [
          {
            address: contracts.disputeResolution.address,
            abi: contracts.disputeResolution.abi,
            functionName: 'getDispute',
            args: [disputeId!],
          },
          {
            address: contracts.disputeResolution.address,
            abi: contracts.disputeResolution.abi,
            functionName: 'getVoteTally',
            args: [disputeId!],
          },
        ]
      : [],
    query: {
      enabled: hasDispute,
    },
  });

  // Fetch historical results for periodical oracles
  const historicalContracts = useMemo(() => {
    if (sequenceNumber <= 0) return [];
    return Array.from({ length: sequenceNumber }, (_, i) => ({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'getHistoricalResult' as const,
      args: [BigInt(requestId), BigInt(i)],
    }));
  }, [requestId, sequenceNumber]);

  const { data: histData } = useReadContracts({
    contracts: historicalContracts,
    query: {
      enabled: historicalContracts.length > 0,
    },
  });

  const detail: RequestDetailData = useMemo(() => {
    const req = data?.[0]?.result as any;
    const submitted = data?.[1]?.result as any;
    const participants = data?.[2]?.result as bigint[] | undefined;
    const subscribers = (data?.[4]?.result as string[]) || [];
    const d = disputeData?.[0]?.result as any;
    const tally = disputeData?.[1]?.result as any;

    const isSubscribed =
      !!address &&
      subscribers.some((s) => s.toLowerCase() === address.toLowerCase());

    // Parse historical results
    const historicalResults: HistoricalResult[] = [];
    if (histData) {
      for (let i = 0; i < histData.length; i++) {
        const hr = histData[i]?.result as any;
        if (hr) {
          historicalResults.push({
            sequenceNumber: i,
            resultHash: hr[0] || '',
            result: hr[1] || '',
            submitterAgentId: Number(hr[2] || 0),
            disputeDeadline: hr[3] || 0n,
            participantAgentIds: (hr[4] as bigint[] || []).map(Number),
          });
        }
      }
    }

    return {
      requestId,
      requester: req?.requester || '',
      queryHash: req?.queryHash || '',
      queryURI: req?.queryURI || '',
      quorumRequired: Number(req?.quorumRequired || 0),
      createdAt: req?.createdAt || 0n,
      startTime: req?.startTime || 0n,
      deadline: req?.deadline || 0n,
      disputeWindow: req?.disputeWindow || 0n,
      interval: req?.interval || 0n,
      status: Number(req?.status ?? 0),
      subscribers,
      isSubscribed,
      resultHash: submitted?.[0] || '',
      result: submitted?.[1] || '',
      submitterAgentId: Number(submitted?.[2] || 0),
      disputeDeadline: submitted?.[3] || 0n,
      participants: (participants || []).map(Number),
      disputeId: Number(disputeId || 0),
      dispute: d
        ? {
            challengerAgentId: Number(d.challengerAgentId || 0),
            originalResultHash: d.originalResultHash || '',
            challengerResultHash: d.challengerResultHash || '',
            votingDeadline: d.votingDeadline || 0n,
            status: Number(d.status ?? 0),
          }
        : null,
      voteTally: tally
        ? {
            forOriginal: Number(tally[0] || 0),
            forChallenger: Number(tally[1] || 0),
            totalEligible: Number(tally[2] || 0),
          }
        : null,
      sequenceNumber,
      historicalResults,
    };
  }, [data, disputeData, histData, requestId, disputeId, address, sequenceNumber]);

  return { detail, isLoading, error };
}
