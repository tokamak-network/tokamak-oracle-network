'use client';

import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { contracts } from '@/config/contracts';

/**
 * Hook to finalize a submitted oracle request after the dispute window has passed.
 * Anyone can call this (permissionless). If a callback target was set, it will be
 * automatically notified on-chain.
 */
export function useFinalizeRequest() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const finalizeRequest = (requestId: number) => {
    writeContract({
      address: contracts.oracleRequestManager.address,
      abi: contracts.oracleRequestManager.abi,
      functionName: 'finalizeResult',
      chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337'),
      args: [BigInt(requestId)],
    });
  };

  return {
    finalizeRequest,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}
