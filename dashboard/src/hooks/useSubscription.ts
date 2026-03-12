'use client';

import { useWriteContract, useWaitForTransactionReceipt, useReadContract, useAccount } from 'wagmi';
import { parseEther } from 'viem';
import { contracts } from '@/config/contracts';

export function useSubscription() {
  const { address } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  /**
   * Subscribe to an oracle request with a callback contract address.
   * @param requestId - The oracle request ID
   * @param callbackAddress - The callback contract address (must be a deployed contract)
   */
  const subscribe = (requestId: number, callbackAddress: `0x${string}`) => {
    writeContract({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'subscribe',
      chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337'),
      args: [BigInt(requestId), callbackAddress],
    });
  };

  const unsubscribe = (requestId: number) => {
    writeContract({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'unsubscribe',
      chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337'),
      args: [BigInt(requestId)],
    });
  };

  /**
   * Deposit TOKAMAK credits for subscription fee payment.
   * Requires prior approval of TOKAMAK to OracleRequestManager.
   */
  const depositCredits = (requestId: number, amount: string) => {
    writeContract({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'depositCredits',
      chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337'),
      args: [BigInt(requestId), parseEther(amount)],
    });
  };

  /**
   * Withdraw remaining TOKAMAK credits.
   */
  const withdrawCredits = (requestId: number, amount: string) => {
    writeContract({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'withdrawCredits',
      chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337'),
      args: [BigInt(requestId), parseEther(amount)],
    });
  };

  /**
   * Approve TOKAMAK tokens for credit deposits.
   */
  const approveForCredits = (amount: string) => {
    writeContract({
      address: contracts.mockTON.address,
      abi: contracts.mockTON.abi,
      functionName: 'approve',
      args: [contracts.oracleRequestManager.address, parseEther(amount)],
    });
  };

  return {
    subscribe,
    unsubscribe,
    depositCredits,
    withdrawCredits,
    approveForCredits,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

/**
 * Read subscriber info for a given request and subscriber address.
 */
export function useSubscriberInfo(requestId: number, subscriberAddress?: `0x${string}`) {
  const { data, refetch, isLoading } = useReadContract({
    address: contracts.oracleRequestManager.address,
    abi: contracts.oracleRequestManager.abi,
    functionName: 'getSubscriberInfo',
    args: subscriberAddress ? [BigInt(requestId), subscriberAddress] : undefined,
    query: {
      enabled: !!subscriberAddress,
    },
  });

  const parsed = data as [string, bigint, bigint, boolean] | undefined;

  return {
    callbackAddress: parsed?.[0] as `0x${string}` | undefined,
    creditBalance: parsed?.[1],
    lastChargedAt: parsed?.[2],
    active: parsed?.[3],
    refetch,
    isLoading,
  };
}
