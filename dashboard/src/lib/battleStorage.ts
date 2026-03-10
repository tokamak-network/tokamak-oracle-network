import { Hex } from 'viem'

export interface OffchainBattleGame {
  gameKey: Hex
  creator: Hex
  prompt: string
  executeAt: bigint
  betAmount: bigint
  responseFormat: 0 | 1 // 0 = YesNo, 1 = UpDown
  deadline: bigint
  disputeWindow: bigint
  
  // Off-chain state
  createdAt: number // timestamp
  status: 'RECRUITING' | 'READY' | 'STARTED' | 'CANCELLED'
  maxParticipants?: number // optional limit
  
  // Participants and their signatures
  participants: Array<{
    address: Hex
    prediction: boolean // true = YES/UP, false = NO/DOWN
    signature?: Hex
    joinedAt: number
  }>
  
  // On-chain reference (set when game starts)
  onchainGameId?: number
}

const STORAGE_KEY = 'tokamak-oracle-battle-games'
const STORAGE_VERSION = 1

interface StorageData {
  version: number
  games: Record<string, OffchainBattleGame>
  lastUpdated: number
}

/**
 * Get all stored games from localStorage
 */
export function getAllOffchainGames(): OffchainBattleGame[] {
  if (typeof window === 'undefined') return []
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return []
    
    const data: StorageData = JSON.parse(stored, (key, value) => {
      // Parse bigint values
      if (key === 'executeAt' || key === 'betAmount' || key === 'deadline' || key === 'disputeWindow') {
        return typeof value === 'string' ? BigInt(value) : value
      }
      return value
    })
    
    if (data.version !== STORAGE_VERSION) {
      console.warn('Storage version mismatch, clearing games')
      localStorage.removeItem(STORAGE_KEY)
      return []
    }
    
    return Object.values(data.games)
  } catch (error) {
    console.error('Failed to load games from localStorage:', error)
    return []
  }
}

/**
 * Get specific game by game key
 */
export function getOffchainGame(gameKey: Hex): OffchainBattleGame | null {
  const games = getAllOffchainGames()
  return games.find(game => game.gameKey === gameKey) ?? null
}

/**
 * Save a game to localStorage
 */
export function saveOffchainGame(game: OffchainBattleGame): void {
  if (typeof window === 'undefined') return
  
  try {
    const games = getAllOffchainGames()
    const existingIndex = games.findIndex(g => g.gameKey === game.gameKey)
    
    if (existingIndex >= 0) {
      games[existingIndex] = game
    } else {
      games.push(game)
    }
    
    const gameMap = games.reduce((acc, g) => {
      acc[g.gameKey] = g
      return acc
    }, {} as Record<string, OffchainBattleGame>)
    
    const data: StorageData = {
      version: STORAGE_VERSION,
      games: gameMap,
      lastUpdated: Date.now(),
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data, (key, value) => {
      // Serialize bigint as string
      if (typeof value === 'bigint') {
        return value.toString()
      }
      return value
    }))
    
    // Dispatch custom event for reactive updates
    window.dispatchEvent(new CustomEvent('battleGameUpdated', { detail: game }))
  } catch (error) {
    console.error('Failed to save game to localStorage:', error)
  }
}

/**
 * Delete a game from localStorage
 */
export function deleteOffchainGame(gameKey: Hex): void {
  if (typeof window === 'undefined') return
  
  try {
    const games = getAllOffchainGames()
    const filtered = games.filter(g => g.gameKey !== gameKey)
    
    const gameMap = filtered.reduce((acc, g) => {
      acc[g.gameKey] = g
      return acc
    }, {} as Record<string, OffchainBattleGame>)
    
    const data: StorageData = {
      version: STORAGE_VERSION,
      games: gameMap,
      lastUpdated: Date.now(),
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data, (key, value) => {
      if (typeof value === 'bigint') {
        return value.toString()
      }
      return value
    }))
    
    window.dispatchEvent(new CustomEvent('battleGameDeleted', { detail: { gameKey } }))
  } catch (error) {
    console.error('Failed to delete game from localStorage:', error)
  }
}

/**
 * Add a participant to a game
 */
export function addParticipantToGame(
  gameKey: Hex,
  participant: Hex,
  prediction: boolean,
  signature?: Hex
): boolean {
  const game = getOffchainGame(gameKey)
  if (!game) return false
  
  // Check if participant already joined
  const existingIndex = game.participants.findIndex(p => p.address.toLowerCase() === participant.toLowerCase())
  
  if (existingIndex >= 0) {
    // Update existing participant
    game.participants[existingIndex] = {
      ...game.participants[existingIndex],
      prediction,
      signature,
      joinedAt: Date.now(),
    }
  } else {
    // Add new participant
    game.participants.push({
      address: participant,
      prediction,
      signature,
      joinedAt: Date.now(),
    })
  }
  
  // Update game status
  if (game.maxParticipants && game.participants.length >= game.maxParticipants) {
    const allHaveSignatures = game.participants.every(p => p.signature)
    if (allHaveSignatures) {
      game.status = 'READY'
    }
  }
  
  saveOffchainGame(game)
  return true
}

/**
 * Get games that are recruiting (not yet started)
 */
export function getRecruitingGames(): OffchainBattleGame[] {
  return getAllOffchainGames().filter(game => 
    game.status === 'RECRUITING' || game.status === 'READY'
  )
}

/**
 * Get games that have been started (have onchain game ID)
 */
export function getStartedGames(): OffchainBattleGame[] {
  return getAllOffchainGames().filter(game => 
    game.status === 'STARTED' && game.onchainGameId !== undefined
  )
}

/**
 * Clean up old games (older than 7 days)
 */
export function cleanupOldGames(): void {
  const games = getAllOffchainGames()
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  
  const cleaned = games.filter(game => 
    game.createdAt > weekAgo || game.status === 'STARTED'
  )
  
  if (cleaned.length !== games.length) {
    const gameMap = cleaned.reduce((acc, g) => {
      acc[g.gameKey] = g
      return acc
    }, {} as Record<string, OffchainBattleGame>)
    
    const data: StorageData = {
      version: STORAGE_VERSION,
      games: gameMap,
      lastUpdated: Date.now(),
    }
    
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data, (key, value) => {
        if (typeof value === 'bigint') {
          return value.toString()
        }
        return value
      }))
    }
  }
}

/**
 * Clear all games from localStorage
 */
export function clearAllGames(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
  window.dispatchEvent(new CustomEvent('battleGamesCleared'))
}