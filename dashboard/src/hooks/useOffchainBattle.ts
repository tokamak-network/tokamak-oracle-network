import { useState, useEffect, useCallback, useRef } from 'react'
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
  cleanupOldGames,
  fetchGameFromServer,
  fetchAllGamesFromServer,
  mergeGameParticipants,
} from '@/lib/battleStorage'
import { 
  generateGameKey, 
  signBattleParticipation,
  signTokenPermit,
  BattleParams, 
  BattleParticipation 
} from '@/lib/battleSigning'

import { contracts } from '@/config/contracts'
import { readContract } from '@wagmi/core'
import { wagmiConfig } from '@/config/wagmi'

const ORACLE_BATTLE_ADDRESS = contracts.oracleBattle.address
const MOCK_TON_ADDRESS = contracts.mockTON.address
const MOCK_TON_ABI = contracts.mockTON.abi

export function useOffchainBattle() {
  const { address } = useAccount()
  const chainId = useChainId()
  const [games, setGames] = useState<OffchainBattleGame[]>([])
  const [loading, setLoading] = useState(false)

  // Load games from localStorage + merge server games (new games AND new participants)
  const loadGames = useCallback(() => {
    const localGames = getAllOffchainGames()
    setGames(localGames)
    
    // Also fetch from server and merge (fire-and-forget, non-blocking)
    fetchAllGamesFromServer().then(serverGames => {
      if (serverGames.length === 0) return

      const localMap = new Map(localGames.map(g => [g.gameKey, g]))
      let changed = false

      for (const sg of serverGames) {
        const localGame = localMap.get(sg.gameKey)

        if (!localGame) {
          // Brand-new game from server — save it
          saveOffchainGame(sg)
          changed = true
        } else {
          // Existing game — merge participants (picks up other users' joins)
          const merged = mergeGameParticipants(localGame, sg)
          if (merged) {
            saveOffchainGame(merged)
            changed = true
          }
        }
      }

      if (changed) {
        setGames(getAllOffchainGames())
      }
    }).catch(() => { /* best-effort */ })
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

  // Join a game with prediction + EIP-712 signature + ERC-2612 permit signature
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

      // 1. Sign EIP-712 participation
      const participation: BattleParticipation = {
        gameKey,
        participant: address,
        prediction,
        nonce,
        deadline: game.deadline,
      }

      const signature = await signBattleParticipation(
        participation, 
        ORACLE_BATTLE_ADDRESS as Hex, 
        chainId
      )

      // 2. Sign ERC-2612 permit (gasless token approval)
      let permitNonce = 0n
      try {
        const n = await readContract(wagmiConfig, {
          address: MOCK_TON_ADDRESS as Hex,
          abi: MOCK_TON_ABI,
          functionName: 'nonces',
          args: [address],
        })
        permitNonce = n as bigint
      } catch {
        permitNonce = 0n
      }

      // Read token name for EIP-712 domain
      let tokenName = 'Tokamak Network Token'
      try {
        const n = await readContract(wagmiConfig, {
          address: MOCK_TON_ADDRESS as Hex,
          abi: MOCK_TON_ABI,
          functionName: 'name',
        })
        tokenName = n as string
      } catch { /* use default */ }

      const permitResult = await signTokenPermit({
        tokenAddress: MOCK_TON_ADDRESS as Hex,
        tokenName,
        owner: address,
        spender: ORACLE_BATTLE_ADDRESS as Hex,
        value: game.betAmount,
        nonce: permitNonce,
        deadline: game.deadline,
        chainId,
      })

      const permitData = {
        deadline: permitResult.deadline.toString(),
        v: permitResult.v,
        r: permitResult.r,
        s: permitResult.s,
      }

      // 3. Store nonce + both signatures
      const success = addParticipantToGame(gameKey, address, prediction, nonce.toString(), signature, permitData)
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
 * Hook to get a specific game by key.
 * Checks localStorage first, then falls back to the API server
 * so that invite links work across browsers.
 */
/** Polling interval for RECRUITING games (ms) */
const POLL_INTERVAL = 5_000

export function useOffchainBattleGame(gameKey: Hex | null) {
  const [game, setGame] = useState<OffchainBattleGame | null>(null)
  const [loading, setLoading] = useState(false)

  // Track game status via ref so the polling interval doesn't need to
  // be torn down / recreated on every state change.
  const gameStatusRef = useRef<string | undefined>()
  gameStatusRef.current = game?.status

  const loadGame = useCallback(async () => {
    if (!gameKey) {
      setGame(null)
      return
    }

    setLoading(true)

    // 1. Try localStorage (instant)
    let foundGame = getOffchainGame(gameKey)

    // 2. Fallback: fetch from server API (for shared invite links)
    if (!foundGame) {
      try {
        foundGame = await fetchGameFromServer(gameKey)
        if (foundGame) {
          // Cache to localStorage for future use
          saveOffchainGame(foundGame)
        }
      } catch {
        // ignore
      }
    }

    setGame(foundGame)
    setLoading(false)
  }, [gameKey])

  // ── Same-browser reactive updates via CustomEvent ──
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

  // ── Cross-browser polling: fetch server & merge new participants ──
  useEffect(() => {
    if (!gameKey) return

    const poll = async () => {
      // Only poll while the game is still recruiting
      if (gameStatusRef.current !== 'RECRUITING') return

      try {
        const serverGame = await fetchGameFromServer(gameKey)
        if (!serverGame) return

        const localGame = getOffchainGame(gameKey)
        if (!localGame) {
          // We don't have it locally yet — save the server version
          saveOffchainGame(serverGame)
          return
        }

        const merged = mergeGameParticipants(localGame, serverGame)
        if (merged) {
          // New data from server — persist & trigger re-render
          saveOffchainGame(merged)
        }
      } catch {
        // Network error — skip this cycle
      }
    }

    const intervalId = setInterval(poll, POLL_INTERVAL)

    return () => clearInterval(intervalId)
  }, [gameKey])

  return {
    game,
    loading,
    refreshGame: loadGame,
  }
}