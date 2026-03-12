import { useState, useEffect, useCallback } from 'react'
import { readContract, writeContract, waitForTransactionReceipt } from '@wagmi/core'
import { Hex, parseEther, decodeEventLog, parseAbiItem, decodeAbiParameters, createPublicClient, http } from 'viem'
import { useAccount, useBalance } from 'wagmi'
import { wagmiConfig } from '@/config/wagmi'
import { contracts } from '@/config/contracts'

const ORACLE_BATTLE_ADDRESS = contracts.oracleBattle.address
const OracleBattleABI = contracts.oracleBattle.abi

export interface OnchainBattleGame {
  gameId: number
  gameKey: Hex
  creator: Hex
  prompt: string
  executeAt: bigint
  betAmount: bigint
  responseFormat: 0 | 1
  status: 0 | 1 | 2 // InProgress, Completed, Failed
  participants: Hex[]
  predictions: boolean[]
  oracleRequestId: bigint
  result: string
  rewardsDistributed: boolean
}

export interface BattleParamsForContract {
  gameKey: Hex
  prompt: string
  executeAt: bigint
  betAmount: bigint
  responseFormat: 0 | 1
  deadline: bigint
  disputeWindow: bigint
}

export interface BattleParticipationForContract {
  gameKey: Hex
  participant: Hex
  prediction: boolean
  nonce: bigint
  deadline: bigint
}

export interface PermitSignatureForContract {
  deadline: bigint
  v: number
  r: Hex
  s: Hex
}

export function useOnchainBattle() {
  const { address } = useAccount()
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // Create and start battle on-chain
  const createAndStartBattle = async (
    params: BattleParamsForContract,
    participations: BattleParticipationForContract[],
    signatures: Hex[],
    permits: PermitSignatureForContract[]
  ): Promise<number | null> => {
    if (!address) return null

    try {
      setLoading(true)

      // Write contract
      const hash = await writeContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'createAndStartBattle',
        args: [params, participations, signatures, permits],
      })

      setLoading(false)
      setConfirming(true)

      // Wait for transaction receipt
      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash })

      // Extract game ID from BattleCreated event
      const battleCreatedEvent = receipt.logs.find((log) => {
        try {
          const decoded = decodeEventLog({
            abi: OracleBattleABI,
            data: log.data,
            topics: log.topics,
          })
          return decoded.eventName === 'BattleCreated'
        } catch {
          return false
        }
      })

      if (battleCreatedEvent) {
        const decoded = decodeEventLog({
          abi: OracleBattleABI,
          data: battleCreatedEvent.data,
          topics: battleCreatedEvent.topics,
        })
        return Number((decoded.args as any)?.gameId)
      }

      return null
    } catch (error) {
      console.error('Failed to create battle:', error)
      throw error // Propagate so caller can show revert reason
    } finally {
      setLoading(false)
      setConfirming(false)
    }
  }

  // Get battle game details
  const getBattleGame = async (gameId: number): Promise<OnchainBattleGame | null> => {
    try {
      const r = await readContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'getBattleGame',
        args: [gameId],
      }) as any

      return {
        gameId: Number(r.gameId),
        gameKey: r.gameKey as Hex,
        creator: r.creator as Hex,
        prompt: r.prompt as string,
        executeAt: BigInt(r.executeAt),
        betAmount: BigInt(r.betAmount),
        responseFormat: Number(r.responseFormat) as 0 | 1,
        status: Number(r.status) as 0 | 1 | 2,
        participants: r.participants as Hex[],
        predictions: r.predictions as boolean[],
        oracleRequestId: BigInt(r.oracleRequestId),
        result: r.result as string,
        rewardsDistributed: r.rewardsDistributed as boolean,
      }
    } catch (error) {
      console.error('Failed to get battle game:', error)
      return null
    }
  }

  // Get pending rewards for a participant
  const getPendingRewards = async (gameId: number, participant: Hex): Promise<bigint | null> => {
    try {
      const result = await readContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'getPendingRewards',
        args: [gameId, participant],
      })

      return result as bigint
    } catch (error) {
      console.error('Failed to get pending rewards:', error)
      return null
    }
  }

  // Claim battle rewards
  const claimBattleRewards = async (gameId: number): Promise<boolean> => {
    if (!address) return false

    try {
      setLoading(true)

      const hash = await writeContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'claimBattleRewards',
        args: [gameId],
      })

      setLoading(false)
      setConfirming(true)

      await waitForTransactionReceipt(wagmiConfig, { hash })
      return true
    } catch (error) {
      console.error('Failed to claim rewards:', error)
      return false
    } finally {
      setLoading(false)
      setConfirming(false)
    }
  }

  // Distribute battle rewards (can be called by anyone)
  const distributeBattleRewards = async (gameId: number): Promise<boolean> => {
    try {
      setLoading(true)

      const hash = await writeContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'distributeBattleRewards',
        args: [gameId],
      })

      setLoading(false)
      setConfirming(true)

      await waitForTransactionReceipt(wagmiConfig, { hash })
      return true
    } catch (error) {
      console.error('Failed to distribute rewards:', error)
      return false
    } finally {
      setLoading(false)
      setConfirming(false)
    }
  }

  // Check if prediction is winning
  const isWinningPrediction = async (result: string, prediction: boolean): Promise<boolean | null> => {
    try {
      const isWinning = await readContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'isWinningPrediction',
        args: [result, prediction],
      })

      return isWinning as boolean
    } catch (error) {
      console.error('Failed to check winning prediction:', error)
      return null
    }
  }

  // Get user's nonce for signing
  const getNonce = async (account: Hex): Promise<bigint | null> => {
    try {
      const nonce = await readContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'getNonce',
        args: [account],
      })

      return nonce as bigint
    } catch (error) {
      console.error('Failed to get nonce:', error)
      return null
    }
  }

  /**
   * Look up the on-chain gameId for a given gameKey by scanning BattleCreated events.
   * Returns null if no on-chain game exists for this key.
   */
  const findGameIdByKey = async (gameKey: Hex): Promise<number | null> => {
    try {
      // Create a standalone viem public client (no wallet connection required)
      const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || 'http://127.0.0.1:8545'
      const client = createPublicClient({ transport: http(rpcUrl) })

      const logs = await client.getLogs({
        address: ORACLE_BATTLE_ADDRESS as Hex,
        event: parseAbiItem(
          'event BattleCreated(uint256 indexed gameId, bytes32 indexed gameKey, address indexed creator, string prompt, uint256 executeAt, uint256 betAmount, uint256 participantCount)'
        ),
        args: { gameKey: gameKey as Hex },
        fromBlock: 0n,
        toBlock: 'latest',
      })

      if (logs.length > 0) {
        return Number((logs[0] as any).args.gameId)
      }
      return null
    } catch (error) {
      console.error('Failed to find game by key:', error)
      return null
    }
  }

  return {
    loading,
    confirming,
    createAndStartBattle,
    getBattleGame,
    getPendingRewards,
    claimBattleRewards,
    distributeBattleRewards,
    isWinningPrediction,
    getNonce,
    findGameIdByKey,
  }
}

/**
 * Hook to reactively watch a specific on-chain battle game
 */
export function useOnchainBattleGame(gameId: number | null) {
  const [game, setGame] = useState<OnchainBattleGame | null>(null)
  const [loading, setLoading] = useState(false)
  const { getBattleGame } = useOnchainBattle()

  const loadGame = useCallback(async () => {
    if (gameId === null) {
      setGame(null)
      return
    }

    setLoading(true)
    const gameData = await getBattleGame(gameId)
    setGame(gameData)
    setLoading(false)
  }, [gameId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadGame()

    // Set up polling for game updates
    const interval = setInterval(loadGame, 10000) // Poll every 10 seconds

    return () => clearInterval(interval)
  }, [loadGame])

  return {
    game,
    loading,
    refreshGame: loadGame,
  }
}

/**
 * Hook to get user's pending rewards for a game
 */
export function useBattleRewards(gameId: number | null) {
  const { address } = useAccount()
  const [pendingRewards, setPendingRewards] = useState<bigint | null>(null)
  const [loading, setLoading] = useState(false)
  const { getPendingRewards, claimBattleRewards } = useOnchainBattle()

  const loadPendingRewards = async () => {
    if (!address || gameId === null) {
      setPendingRewards(null)
      return
    }

    setLoading(true)
    const rewards = await getPendingRewards(gameId, address)
    setPendingRewards(rewards)
    setLoading(false)
  }

  const claimRewards = async (): Promise<boolean> => {
    if (gameId === null) return false

    const success = await claimBattleRewards(gameId)
    if (success) {
      // Reload pending rewards after successful claim
      loadPendingRewards()
    }
    return success
  }

  useEffect(() => {
    loadPendingRewards()

    const interval = setInterval(loadPendingRewards, 15000) // Poll every 15 seconds
    return () => clearInterval(interval)
  }, [address, gameId])

  return {
    pendingRewards,
    loading,
    claimRewards,
    refreshRewards: loadPendingRewards,
  }
}

// ─── Oracle Request Status ────────────────────────────

const ORM_ADDRESS = contracts.oracleRequestManager.address
const ORM_ABI = contracts.oracleRequestManager.abi

/** Status names matching the Solidity enum */
// Matches Solidity: enum RequestStatus { Pending, Submitted, Disputed, Finalized, Failed }
export const REQUEST_STATUS_NAMES: Record<number, string> = {
  0: 'Pending',
  1: 'Submitted',
  2: 'Disputed',
  3: 'Finalized',
  4: 'Failed',
}

export interface OracleRequestInfo {
  requestId: bigint
  status: number      // 0=Pending,1=Submitted,2=Disputed,3=Finalized,4=Failed
  startTime: bigint
  deadline: bigint
  disputeWindow: bigint
  // Submitted result (populated when status >= 1)
  submittedResult?: string
  submitterAgentId?: number
  disputeDeadline?: number
}

/**
 * Hook to track the oracle request lifecycle for a battle game.
 * Reads OracleRequestManager.getRequest + getSubmittedResult.
 */
export function useOracleRequestStatus(requestId: bigint | null) {
  const [info, setInfo] = useState<OracleRequestInfo | null>(null)
  const [loading, setLoading] = useState(false)

  const loadInfo = useCallback(async () => {
    if (requestId === null || requestId === undefined) {
      setInfo(null)
      return
    }

    try {
      setLoading(true)

      // 1. Get request metadata
      const req = await readContract(wagmiConfig, {
        address: ORM_ADDRESS as Hex,
        abi: ORM_ABI,
        functionName: 'getRequest',
        args: [requestId],
      }) as any

      const status = Number(req.status)
      const result: OracleRequestInfo = {
        requestId,
        status,
        startTime: BigInt(req.startTime),
        deadline: BigInt(req.deadline),
        disputeWindow: BigInt(req.disputeWindow),
      }

      // 2. If submitted or later, get the submitted result
      if (status >= 1) {
        try {
          const sr = await readContract(wagmiConfig, {
            address: ORM_ADDRESS as Hex,
            abi: ORM_ABI,
            functionName: 'getSubmittedResult',
            args: [requestId],
          }) as any

          // getSubmittedResult returns multiple values → array [resultHash, resultBytes, submitterAgentId, disputeDeadline]
          const resultBytes: Hex = sr[1]
          if (resultBytes && resultBytes !== '0x') {
            // resultBytes is abi.encode(string) — use viem to decode (browser-safe)
            const [decoded] = decodeAbiParameters([{ type: 'string' }], resultBytes)
            result.submittedResult = decoded as string
          }
          result.submitterAgentId = Number(sr[2])
          result.disputeDeadline = Number(sr[3])
        } catch (e) {
          console.error('getSubmittedResult decode error:', e)
        }
      }

      setInfo(result)
    } catch (error) {
      console.error('Failed to load oracle request info:', error)
      setInfo(null)
    } finally {
      setLoading(false)
    }
  }, [requestId])

  useEffect(() => {
    loadInfo()
    const interval = setInterval(loadInfo, 10_000)
    return () => clearInterval(interval)
  }, [loadInfo])

  return { info, loading, refresh: loadInfo }
}

/**
 * Call OracleRequestManager.finalizeResult(requestId) — anyone can call after dispute window.
 */
export function useFinalizeAndDistribute() {
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const finalizeResult = async (requestId: bigint): Promise<boolean> => {
    try {
      setLoading(true)
      const hash = await writeContract(wagmiConfig, {
        address: ORM_ADDRESS as Hex,
        abi: ORM_ABI,
        functionName: 'finalizeResult',
        args: [requestId],
      })
      setLoading(false)
      setConfirming(true)
      await waitForTransactionReceipt(wagmiConfig, { hash })
      return true
    } catch (error) {
      console.error('finalizeResult failed:', error)
      return false
    } finally {
      setLoading(false)
      setConfirming(false)
    }
  }

  const distributeRewards = async (gameId: number): Promise<boolean> => {
    try {
      setLoading(true)
      const hash = await writeContract(wagmiConfig, {
        address: contracts.oracleBattle.address as Hex,
        abi: contracts.oracleBattle.abi,
        functionName: 'distributeBattleRewards',
        args: [gameId],
      })
      setLoading(false)
      setConfirming(true)
      await waitForTransactionReceipt(wagmiConfig, { hash })
      return true
    } catch (error) {
      console.error('distributeBattleRewards failed:', error)
      return false
    } finally {
      setLoading(false)
      setConfirming(false)
    }
  }

  return { finalizeResult, distributeRewards, loading, confirming }
}