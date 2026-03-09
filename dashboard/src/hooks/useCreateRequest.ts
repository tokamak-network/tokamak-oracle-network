'use client';

import { useWriteContract, useWaitForTransactionReceipt, useReadContract, useAccount } from 'wagmi';
import { keccak256, toHex, parseEther } from 'viem';
import { contracts } from '@/config/contracts';

/**
 * ResponseFormat enum matching the smart contract:
 *   0 = YesNo
 *   1 = UpDown
 */
const RESPONSE_FORMAT_MAP: Record<string, number> = {
  YES_NO: 0,
  UP_DOWN: 1,
};

const REGISTRATION_FEE = parseEther('1000');

export function useCreateRequest() {
  const { address } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Check TON allowance
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: contracts.mockTON.address,
    abi: contracts.mockTON.abi,
    functionName: 'allowance',
    args: address ? [address, contracts.oracleRequestManager.address] : undefined,
    query: {
      enabled: !!address,
    }
  });

  const { data: balance } = useReadContract({
    address: contracts.mockTON.address,
    abi: contracts.mockTON.abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    }
  });

  const isAllowanceSufficient = typeof allowance === 'bigint' && allowance >= REGISTRATION_FEE;
  const isBalanceSufficient = typeof balance === 'bigint' && balance >= REGISTRATION_FEE;

  const approveTon = () => {
    if (!isBalanceSufficient) {
      alert('1,000 TON 잔액이 부족합니다. Faucet에서 토큰을 먼저 받으세요.');
      return;
    }
    writeContract({
      address: contracts.mockTON.address,
      abi: contracts.mockTON.abi,
      functionName: 'approve',
      args: [contracts.oracleRequestManager.address, REGISTRATION_FEE * 100n], 
    });
  };

  const createRequest = (params: {
    prompt: string;
    responseFormat: 'YES_NO' | 'UP_DOWN';
    quorumRequired: number;
    startTime: number;
    deadline: number;
    disputeWindowSeconds: number;
    interval?: number;
  }) => {
    // Ensure prompt is stringified consistently
    let normalizedPrompt = params.prompt;
    try {
      const obj = JSON.parse(params.prompt);
      normalizedPrompt = JSON.stringify(obj);
    } catch (e) {
      normalizedPrompt = params.prompt.trim();
    }

    const queryURI = normalizedPrompt;
    const queryHash = keccak256(toHex(normalizedPrompt));
    const responseFormatEnum = RESPONSE_FORMAT_MAP[params.responseFormat] ?? 0;

    writeContract({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'createRequest',
      chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337'),
      args: [
        queryURI,
        queryHash,
        responseFormatEnum,
        BigInt(params.quorumRequired),
        BigInt(params.startTime),
        BigInt(params.deadline),
        BigInt(params.disputeWindowSeconds),
        BigInt(params.interval || 0),
      ],
    });
  };

  return {
    createRequest,
    approveTon,
    isAllowanceSufficient,
    refetchAllowance,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}
