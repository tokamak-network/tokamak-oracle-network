import { useState, useEffect } from 'react'
import { readContract, writeContract, waitForTransactionReceipt } from '@wagmi/core'
import { Hex, parseEther, decodeEventLog } from 'viem'
import { useAccount, useBalance } from 'wagmi'
import { wagmiConfig } from '@/config/wagmi'

// Import ABI
import OracleBattleABI from '@/config/abi/OracleBattle.json'

const ORACLE_BATTLE_ADDRESS = '0x...' // TODO: Update with actual deployed address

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

export function useOnchainBattle() {
  const { address } = useAccount()
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // Create and start battle on-chain
  const createAndStartBattle = async (
    params: BattleParamsForContract,
    participations: BattleParticipationForContract[],
    signatures: Hex[]
  ): Promise<number | null> => {
    if (!address) return null

    try {
      setLoading(true)

      // Write contract
      const hash = await writeContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'createAndStartBattle',
        args: [params, participations, signatures],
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
      return null
    } finally {
      setLoading(false)
      setConfirming(false)
    }
  }

  // Get battle game details
  const getBattleGame = async (gameId: number): Promise<OnchainBattleGame | null> => {
    try {
      const result = await readContract(wagmiConfig, {
        address: ORACLE_BATTLE_ADDRESS as Hex,
        abi: OracleBattleABI,
        functionName: 'getBattleGame',
        args: [gameId],
      }) as any[]

      return {
        gameId: Number(result[0]),
        gameKey: result[1] as Hex,
        creator: result[2] as Hex,
        prompt: result[3] as string,
        executeAt: BigInt(result[4]),
        betAmount: BigInt(result[5]),
        responseFormat: Number(result[6]) as 0 | 1,
        status: Number(result[7]) as 0 | 1 | 2,
        participants: result[8] as Hex[],
        predictions: result[9] as boolean[],
        oracleRequestId: BigInt(result[10]),
        result: result[11] as string,
        rewardsDistributed: result[12] as boolean,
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
  }
}

/**
 * Hook to reactively watch a specific on-chain battle game
 */
export function useOnchainBattleGame(gameId: number | null) {
  const [game, setGame] = useState<OnchainBattleGame | null>(null)
  const [loading, setLoading] = useState(false)
  const { getBattleGame } = useOnchainBattle()

  const loadGame = async () => {
    if (gameId === null) {
      setGame(null)
      return
    }

    setLoading(true)
    const gameData = await getBattleGame(gameId)
    setGame(gameData)
    setLoading(false)
  }

  useEffect(() => {
    loadGame()

    // Set up polling for game updates
    const interval = setInterval(loadGame, 10000) // Poll every 10 seconds

    return () => clearInterval(interval)
  }, [gameId, getBattleGame])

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