import { useState, useEffect, useCallback } from 'react'
import { Hex } from 'viem'
import { useAccount, useChainId } from 'wagmi'
import { 
  OffchainBattleGame, 
  getAllOffchainGames, 
  getOffchainGame, 
  saveOffchainGame, 
  addParticipantToGame, 
  deleteOffchainGame,
  getRecruitingGames,
  cleanupOldGames
} from '@/lib/battleStorage'
import { 
  generateGameKey, 
  signBattleParticipation, 
  BattleParams, 
  BattleParticipation 
} from '@/lib/battleSigning'

const ORACLE_BATTLE_ADDRESS = '0x...' // TODO: Update with actual deployed address

export function useOffchainBattle() {
  const { address } = useAccount()
  const chainId = useChainId()
  const [games, setGames] = useState<OffchainBattleGame[]>([])
  const [loading, setLoading] = useState(false)

  // Load games from localStorage
  const loadGames = useCallback(() => {
    setGames(getAllOffchainGames())
  }, [])

  // Create a new battle game
  const createGame = useCallback(async (params: {
    prompt: string
    executeAt: bigint
    betAmount: bigint
    responseFormat: 0 | 1
    disputeWindow?: bigint
    maxParticipants?: number
  }): Promise<Hex | null> => {
    if (!address) return null

    try {
      setLoading(true)

      const now = Date.now()
      const gameKey = generateGameKey(address, now)
      const deadline = BigInt(Math.floor(now / 1000) + 3600) // 1 hour from now
      
      const game: OffchainBattleGame = {
        gameKey,
        creator: address,
        prompt: params.prompt,
        executeAt: params.executeAt,
        betAmount: params.betAmount,
        responseFormat: params.responseFormat,
        deadline: deadline,
        disputeWindow: params.disputeWindow ?? BigInt(3600),
        
        createdAt: now,
        status: 'RECRUITING',
        maxParticipants: params.maxParticipants,
        participants: [],
      }

      saveOffchainGame(game)
      loadGames()
      
      return gameKey
    } catch (error) {
      console.error('Failed to create game:', error)
      return null
    } finally {
      setLoading(false)
    }
  }, [address, loadGames])

  // Join a game with prediction and signature
  const joinGame = useCallback(async (
    gameKey: Hex, 
    prediction: boolean,
    nonce: bigint
  ): Promise<boolean> => {
    if (!address || !chainId) return false

    try {
      setLoading(true)

      const game = getOffchainGame(gameKey)
      if (!game) {
        console.error('Game not found')
        return false
      }

      if (game.status !== 'RECRUITING') {
        console.error('Game is not accepting participants')
        return false
      }

      // Check if already participating
      const existing = game.participants.find(p => 
        p.address.toLowerCase() === address.toLowerCase()
      )

      // Create participation struct for signing
      const participation: BattleParticipation = {
        gameKey,
        participant: address,
        prediction,
        nonce,
        deadline: game.deadline,
      }

      // Sign the participation
      const signature = await signBattleParticipation(
        participation, 
        ORACLE_BATTLE_ADDRESS as Hex, 
        chainId
      )

      // Add to game
      const success = addParticipantToGame(gameKey, address, prediction, signature)
      if (success) {
        loadGames()
      }

      return success
    } catch (error) {
      console.error('Failed to join game:', error)
      return false
    } finally {
      setLoading(false)
    }
  }, [address, chainId, loadGames])

  // Leave a game (remove participation)
  const leaveGame = useCallback((gameKey: Hex): boolean => {
    if (!address) return false

    const game = getOffchainGame(gameKey)
    if (!game) return false

    // Only creator can delete game, or participant can remove themselves
    if (game.creator.toLowerCase() === address.toLowerCase()) {
      deleteOffchainGame(gameKey)
      loadGames()
      return true
    } else {
      // Remove participant
      game.participants = game.participants.filter(p => 
        p.address.toLowerCase() !== address.toLowerCase()
      )
      saveOffchainGame(game)
      loadGames()
      return true
    }
  }, [address, loadGames])

  // Get games recruiting participants
  const getRecruitingGamesList = useCallback(() => {
    return getRecruitingGames()
  }, [])

  // Check if user is participating in a game
  const isParticipating = useCallback((gameKey: Hex): boolean => {
    if (!address) return false
    
    const game = getOffchainGame(gameKey)
    if (!game) return false

    return game.participants.some(p => 
      p.address.toLowerCase() === address.toLowerCase()
    )
  }, [address])

  // Get user's participation details for a game
  const getParticipation = useCallback((gameKey: Hex) => {
    if (!address) return null
    
    const game = getOffchainGame(gameKey)
    if (!game) return null

    return game.participants.find(p => 
      p.address.toLowerCase() === address.toLowerCase()
    ) ?? null
  }, [address])

  // Check if user is creator of a game
  const isCreator = useCallback((gameKey: Hex): boolean => {
    if (!address) return false
    
    const game = getOffchainGame(gameKey)
    if (!game) return false

    return game.creator.toLowerCase() === address.toLowerCase()
  }, [address])

  // Listen to storage events for reactive updates
  useEffect(() => {
    loadGames()
    
    // Clean up old games on mount
    cleanupOldGames()

    const handleGameUpdate = () => loadGames()
    const handleGameDelete = () => loadGames()
    const handleGamesCleared = () => loadGames()

    window.addEventListener('battleGameUpdated', handleGameUpdate)
    window.addEventListener('battleGameDeleted', handleGameDelete)
    window.addEventListener('battleGamesCleared', handleGamesCleared)

    return () => {
      window.removeEventListener('battleGameUpdated', handleGameUpdate)
      window.removeEventListener('battleGameDeleted', handleGameDelete)
      window.removeEventListener('battleGamesCleared', handleGamesCleared)
    }
  }, [loadGames])

  return {
    games,
    loading,
    createGame,
    joinGame,
    leaveGame,
    getRecruitingGamesList,
    isParticipating,
    getParticipation,
    isCreator,
    refreshGames: loadGames,
  }
}

/**
 * Hook to get a specific game by key
 */
export function useOffchainBattleGame(gameKey: Hex | null) {
  const [game, setGame] = useState<OffchainBattleGame | null>(null)
  const [loading, setLoading] = useState(false)

  const loadGame = useCallback(() => {
    if (!gameKey) {
      setGame(null)
      return
    }

    setLoading(true)
    const foundGame = getOffchainGame(gameKey)
    setGame(foundGame)
    setLoading(false)
  }, [gameKey])

  useEffect(() => {
    loadGame()

    const handleGameUpdate = (event: Event) => {
      const customEvent = event as CustomEvent
      if (customEvent.detail?.gameKey === gameKey) {
        loadGame()
      }
    }

    const handleGameDelete = (event: Event) => {
      const customEvent = event as CustomEvent
      if (customEvent.detail?.gameKey === gameKey) {
        setGame(null)
      }
    }

    window.addEventListener('battleGameUpdated', handleGameUpdate)
    window.addEventListener('battleGameDeleted', handleGameDelete)

    return () => {
      window.removeEventListener('battleGameUpdated', handleGameUpdate)
      window.removeEventListener('battleGameDeleted', handleGameDelete)
    }
  }, [loadGame, gameKey])

  return {
    game,
    loading,
    refreshGame: loadGame,
  }
}