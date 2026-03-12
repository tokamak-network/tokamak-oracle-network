'use client';

import { useState, useCallback } from 'react';
import { useAccount, useBalance, useReadContract, usePublicClient } from 'wagmi';
import { parseEther, formatEther, keccak256, encodeAbiParameters, pad, toHex, concat, encodeFunctionData } from 'viem';
import { contracts } from '@/config/contracts';

const ETH_FAUCET_AMOUNT = parseEther('100');
const TON_FAUCET_AMOUNT = parseEther('10000');

type FaucetStatus = 'idle' | 'pending' | 'success' | 'error';

export function useFaucet() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();

  /* ── Balances ── */
  const {
    data: ethBalance,
    refetch: refetchEth,
  } = useBalance({ address });

  const {
    data: tonBalanceRaw,
    refetch: refetchTon,
  } = useReadContract({
    ...contracts.mockTON,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const tonBalance = tonBalanceRaw as bigint | undefined;

  /* ── ETH Faucet (anvil_setBalance) ── */
  const [ethStatus, setEthStatus] = useState<FaucetStatus>('idle');
  const [ethError, setEthError] = useState<string | null>(null);

  const requestEth = useCallback(async () => {
    if (!address || !publicClient) return;
    setEthStatus('pending');
    setEthError(null);
    try {
      const currentBalance = await publicClient.getBalance({ address });
      const newBalance = currentBalance + ETH_FAUCET_AMOUNT;

      // anvil_setBalance is a custom Anvil JSON-RPC method
      await (publicClient as any).request({
        method: 'anvil_setBalance' as any,
        params: [address, `0x${newBalance.toString(16)}`],
      });

      setEthStatus('success');
      refetchEth();
      setTimeout(() => setEthStatus('idle'), 3000);
    } catch (e: any) {
      setEthStatus('error');
      setEthError(e?.shortMessage || e?.message || 'Failed to request ETH');
      setTimeout(() => setEthStatus('idle'), 5000);
    }
  }, [address, publicClient, refetchEth]);

  /* ── TOKAMAK Faucet (anvil_setStorageAt) ── */
  const [tonStatus, setTonStatus] = useState<FaucetStatus>('idle');
  const [tonError, setTonError] = useState<string | null>(null);

  const requestTon = useCallback(async () => {
    if (!address || !publicClient || !contracts.mockTON.address || contracts.mockTON.address === '0x') {
      setTonStatus('error');
      setTonError('Wallet not connected or MockTON address not configured');
      return;
    }

    setTonStatus('pending');
    setTonError(null);
    try {
      // 1. Get current balance directly from the contract
      const currentBalance = await publicClient.readContract({
        ...contracts.mockTON,
        functionName: 'balanceOf',
        args: [address],
      }) as bigint;

      const newBalance = currentBalance + TON_FAUCET_AMOUNT;

      // 2. Calculate storage slot for mapping _balances[address] at slot 0
      // In Solidity, mapping slot for _balances[address] is keccak256(padded_key + padded_slot)
      const slot = keccak256(
        concat([
          pad(address, { size: 32 }),
          pad(toHex(0n), { size: 32 })
        ])
      );

      // 3. Directly manipulate storage on Anvil
      await (publicClient as any).request({
        method: 'anvil_setStorageAt' as any,
        params: [
          contracts.mockTON.address,
          slot,
          pad(toHex(newBalance), { size: 32 })
        ],
      });

      // 4. Update total supply as well (at slot 2)
      const currentTotalSupply = await publicClient.readContract({
        ...contracts.mockTON,
        functionName: 'totalSupply',
      }) as bigint;
      
      const newTotalSupply = currentTotalSupply + TON_FAUCET_AMOUNT;
      await (publicClient as any).request({
        method: 'anvil_setStorageAt' as any,
        params: [
          contracts.mockTON.address,
          pad(toHex(2n), { size: 32 }),
          pad(toHex(newTotalSupply), { size: 32 })
        ],
      });

      // 5. Mine a block to trigger state changes in some providers/hooks
      await (publicClient as any).request({
        method: 'evm_mine' as any,
      });

      setTonStatus('success');
      
      // Force UI updates
      await refetchTon();
      setTimeout(() => refetchTon(), 500);
      setTimeout(() => refetchTon(), 2000);
      setTimeout(() => setTonStatus('idle'), 3000);
    } catch (e: any) {
      console.error('Faucet error:', e);
      setTonStatus('error');
      setTonError(e?.shortMessage || e?.message || 'Failed to update TOKAMAK balance');
      setTimeout(() => setTonStatus('idle'), 5000);
    }
  }, [address, publicClient, refetchTon]);

  return {
    isConnected,
    address,
    ethBalance: ethBalance ? ethBalance.value : undefined,
    ethFormatted: ethBalance ? Number(ethBalance.formatted).toFixed(4) : '0',
    tonBalance,
    tonFormatted: tonBalance !== undefined ? Number(formatEther(tonBalance)).toLocaleString('en-US', { maximumFractionDigits: 1 }) : '0',
    ethFaucetAmount: '100',
    tonFaucetAmount: '10,000',
    requestEth,
    requestTon,
    ethStatus,
    tonStatus,
    ethError,
    tonError,
  };
}
