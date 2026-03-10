'use client';

import { useMemo } from 'react';
import { useReadContracts, useAccount } from 'wagmi';
import { contracts } from '@/config/contracts';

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
    ],
  });

  const disputeId = data?.[3]?.result as bigint | undefined;
  const hasDispute = disputeId !== undefined && disputeId > 0n;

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
    };
  }, [data, disputeData, requestId, disputeId, address]);

  return { detail, isLoading, error };
}
