'use client';

import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { contracts } from '@/config/contracts';

export function useSubscription() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const subscribe = (requestId: number) => {
    writeContract({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'subscribe',
      chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337'),
      args: [BigInt(requestId)],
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

  return {
    subscribe,
    unsubscribe,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}
