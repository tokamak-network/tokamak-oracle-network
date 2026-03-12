import { Hex, encodeFunctionData, TypedDataDomain } from 'viem'
import { signTypedData } from '@wagmi/core'

// Define TypedDataField interface manually
interface TypedDataField {
  name: string
  type: string
}
import { wagmiConfig } from '@/config/wagmi'

// EIP-712 Types for BattleParticipation
const BATTLE_PARTICIPATION_TYPES: Record<string, TypedDataField[]> = {
  BattleParticipation: [
    { name: 'gameKey', type: 'bytes32' },
    { name: 'participant', type: 'address' },
    { name: 'prediction', type: 'bool' },
    { name: 'nonce', type: 'uint256' },
    { name: 'deadline', type: 'uint256' },
  ],
}

export interface BattleParticipation {
  gameKey: Hex
  participant: Hex
  prediction: boolean
  nonce: bigint
  deadline: bigint
}

export interface BattleParams {
  gameKey: Hex
  prompt: string
  executeAt: bigint
  betAmount: bigint
  responseFormat: 0 | 1 // 0 = YesNo, 1 = UpDown
  deadline: bigint
  disputeWindow: bigint
}

/**
 * Create EIP-712 domain for OracleBattle contract
 */
export function createBattleDomain(
  contractAddress: Hex,
  chainId: number
): TypedDataDomain {
  return {
    name: 'OracleBattle',
    version: '1',
    chainId,
    verifyingContract: contractAddress,
  }
}

/**
 * Sign a battle participation using EIP-712
 */
export async function signBattleParticipation(
  participation: BattleParticipation,
  contractAddress: Hex,
  chainId: number
): Promise<Hex> {
  const domain = createBattleDomain(contractAddress, chainId)

  const signature = await signTypedData(wagmiConfig, {
    domain,
    types: BATTLE_PARTICIPATION_TYPES,
    primaryType: 'BattleParticipation',
    message: participation as any,
  })

  return signature
}

/**
 * ERC-2612 Permit signature result
 */
export interface PermitSignatureResult {
  deadline: bigint
  v: number
  r: Hex
  s: Hex
}

/**
 * Sign an ERC-2612 permit for gasless token approval.
 * The participant signs off-chain; the game creator submits on-chain.
 */
export async function signTokenPermit(params: {
  tokenAddress: Hex
  tokenName: string
  owner: Hex
  spender: Hex
  value: bigint
  nonce: bigint
  deadline: bigint
  chainId: number
}): Promise<PermitSignatureResult> {
  const domain: TypedDataDomain = {
    name: params.tokenName,
    version: '1',
    chainId: params.chainId,
    verifyingContract: params.tokenAddress,
  }

  const PERMIT_TYPES = {
    Permit: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
    ],
  }

  const signature = await signTypedData(wagmiConfig, {
    domain,
    types: PERMIT_TYPES,
    primaryType: 'Permit',
    message: {
      owner: params.owner,
      spender: params.spender,
      value: params.value,
      nonce: params.nonce,
      deadline: params.deadline,
    } as any,
  })

  // Decompose signature into v, r, s
  const r = `0x${signature.slice(2, 66)}` as Hex
  const s = `0x${signature.slice(66, 130)}` as Hex
  const v = parseInt(signature.slice(130, 132), 16)

  return { deadline: params.deadline, v, r, s }
}

/**
 * Generate a unique game key from creator and timestamp
 */
export function generateGameKey(creator: string, timestamp?: number): Hex {
  const ts = timestamp ?? Date.now()
  const randomSuffix = Math.random().toString(36).substring(2, 8)
  const combined = `${creator.toLowerCase()}-${ts}-${randomSuffix}`
  
  // Simple hash to bytes32
  const encoder = new TextEncoder()
  const data = encoder.encode(combined)
  
  // Create a deterministic bytes32 from the combined string
  const hash = Array.from(data)
    .reduce((acc, byte, i) => acc + (byte << ((i % 4) * 8)), 0)
    .toString(16)
    .padStart(64, '0')
  
  return `0x${hash}` as Hex
}

/**
 * Validate if a signature is valid length (65 bytes)
 */
export function isValidSignatureLength(signature: string): boolean {
  return signature.length === 132 && signature.startsWith('0x') // 0x + 130 hex chars = 65 bytes
}

/**
 * Format game key for display
 */
export function formatGameKey(gameKey: Hex): string {
  return `${gameKey.slice(0, 8)}...${gameKey.slice(-6)}`
}

/**
 * Generate shareable game URL
 */
export function generateGameURL(gameKey: Hex, baseURL?: string): string {
  const base = baseURL ?? typeof window !== 'undefined' ? window.location.origin : ''
  return `${base}/battle/${gameKey}`
}