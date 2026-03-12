import type { Abi } from 'viem';
import IdentityRegistryABI from './abi/IdentityRegistry.json';
import StakingManagerABI from './abi/StakingManager.json';
import OracleRequestManagerABI from './abi/OracleRequestManager.json';
import DisputeResolutionABI from './abi/DisputeResolution.json';
import LivenessMonitorABI from './abi/LivenessMonitor.json';
import RewardPoolABI from './abi/RewardPool.json';
import MockTONABI from './abi/MockTON.json';
import MockCallbackReceiverABI from './abi/MockCallbackReceiver.json';
import OracleBattleABI from './abi/OracleBattle.json';

export const contracts = {
  identityRegistry: {
    address: (process.env.NEXT_PUBLIC_IDENTITY_REGISTRY || '0x') as `0x${string}`,
    abi: IdentityRegistryABI as unknown as Abi,
  },
  stakingManager: {
    address: (process.env.NEXT_PUBLIC_STAKING_MANAGER || '0x') as `0x${string}`,
    abi: StakingManagerABI as unknown as Abi,
  },
  oracleRequestManager: {
    address: (process.env.NEXT_PUBLIC_ORACLE_REQUEST_MANAGER || '0x') as `0x${string}`,
    abi: OracleRequestManagerABI as unknown as Abi,
  },
  disputeResolution: {
    address: (process.env.NEXT_PUBLIC_DISPUTE_RESOLUTION || '0x') as `0x${string}`,
    abi: DisputeResolutionABI as unknown as Abi,
  },
  livenessMonitor: {
    address: (process.env.NEXT_PUBLIC_LIVENESS_MONITOR || '0x') as `0x${string}`,
    abi: LivenessMonitorABI as unknown as Abi,
  },
  rewardPool: {
    address: (process.env.NEXT_PUBLIC_REWARD_POOL || '0x') as `0x${string}`,
    abi: RewardPoolABI as unknown as Abi,
  },
  mockTON: {
    address: (process.env.NEXT_PUBLIC_MOCK_TON || '0x') as `0x${string}`,
    abi: MockTONABI as unknown as Abi,
  },
  mockCallbackReceiver: {
    address: (process.env.NEXT_PUBLIC_MOCK_CALLBACK_RECEIVER || '0x') as `0x${string}`,
    abi: MockCallbackReceiverABI as unknown as Abi,
  },
  oracleBattle: {
    address: (process.env.NEXT_PUBLIC_ORACLE_BATTLE || '0x') as `0x${string}`,
    abi: OracleBattleABI as unknown as Abi,
  },
} as const;
