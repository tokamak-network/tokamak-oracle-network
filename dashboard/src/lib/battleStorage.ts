import { Hex } from 'viem'

// ═══════════════════════════════════════════════════════
// API helpers — sync game data with the Next.js server
// so invite links work across browsers / users.
// ═══════════════════════════════════════════════════════

const API_BASE = '/api/battle/games'

/** Serialise a game for JSON transport (BigInt → string) */
function serialiseGame(game: OffchainBattleGame): any {
  return JSON.parse(JSON.stringify(game, (_key, value) =>
    typeof value === 'bigint' ? value.toString() : value
  ))
}

/** Deserialise a game from JSON transport (string → BigInt for known fields) */
function deserialiseGame(raw: any): OffchainBattleGame {
  const bigintKeys = new Set(['executeAt', 'betAmount', 'deadline', 'disputeWindow'])
  const walk = (obj: any, parentKey?: string): any => {
    if (obj === null || obj === undefined) return obj
    if (Array.isArray(obj)) return obj.map(v => walk(v, parentKey))
    if (typeof obj === 'object') {
      const out: any = {}
      for (const [k, v] of Object.entries(obj)) {
        // Skip BigInt conversion for nested fields inside permitSignature
        // (permitSignature.deadline must stay as string)
        if (parentKey === 'permitSignature') {
          out[k] = v
        } else {
          out[k] = bigintKeys.has(k) && typeof v === 'string' ? BigInt(v) : walk(v, k)
        }
      }
      return out
    }
    return obj
  }
  return walk(raw) as OffchainBattleGame
}

/**
 * Merge participants from two game copies (union by address).
 * For participants in both, keep the version that has more data (signature + permit).
 * Returns the merged game, or null if nothing changed.
 */
export function mergeGameParticipants(
  localGame: OffchainBattleGame,
  serverGame: OffchainBattleGame
): OffchainBattleGame | null {
  const localMap = new Map(
    localGame.participants.map(p => [p.address.toLowerCase(), p])
  )

  let changed = false
  const merged = [...localGame.participants]

  for (const sp of serverGame.participants) {
    const addr = sp.address.toLowerCase()
    const existing = localMap.get(addr)

    if (!existing) {
      // New participant from server — add it
      merged.push(sp)
      changed = true
    } else if (!existing.signature && sp.signature) {
      // Server has a signature we don't have locally — update
      const idx = merged.findIndex(p => p.address.toLowerCase() === addr)
      if (idx >= 0) {
        merged[idx] = { ...existing, ...sp }
        changed = true
      }
    } else if (!existing.permitSignature && sp.permitSignature) {
      // Server has permit we don't have locally — update
      const idx = merged.findIndex(p => p.address.toLowerCase() === addr)
      if (idx >= 0) {
        merged[idx] = { ...existing, permitSignature: sp.permitSignature }
        changed = true
      }
    }
  }

  if (!changed) return null

  return { ...localGame, participants: merged }
}

/**
 * Sync game to server with merge-before-push strategy.
 * 1. Fetch current server state
 * 2. Merge server participants into local game
 * 3. Push merged result to server
 * This prevents overwriting other users' participation data.
 */
export function syncGameToServer(game: OffchainBattleGame): void {
  if (typeof window === 'undefined') return

  // Fire-and-forget: fetch → merge → push
  ;(async () => {
    try {
      // Try to fetch server version first
      const res = await fetch(`${API_BASE}/${game.gameKey}`)
      if (res.ok) {
        const { game: serverRaw } = await res.json()
        if (serverRaw) {
          const serverGame = deserialiseGame(serverRaw)
          // Merge server participants into the game we're about to push
          const merged = mergeGameParticipants(game, serverGame)
          if (merged) {
            game = merged
            // Also save merged version back to localStorage
            _saveToLocalStorageOnly(game)
            window.dispatchEvent(new CustomEvent('battleGameUpdated', { detail: game }))
          }
        }
      }
    } catch {
      // Server unreachable — push local as-is
    }

    // Push to server
    fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: serialiseGame(game) }),
    }).catch(() => { /* best-effort */ })
  })()
}

/** PUT (update) game on server (fire-and-forget) */
export function updateGameOnServer(game: OffchainBattleGame): void {
  if (typeof window === 'undefined') return
  fetch(`${API_BASE}/${game.gameKey}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ game: serialiseGame(game) }),
  }).catch(() => { /* best-effort */ })
}

/**
 * Internal: write games to localStorage without triggering events or server sync.
 * Used by syncGameToServer to save merge results without recursion.
 */
function _saveToLocalStorageOnly(game: OffchainBattleGame): void {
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

    localStorage.setItem(STORAGE_KEY, JSON.stringify(data, (_key, value) => {
      if (typeof value === 'bigint') return value.toString()
      return value
    }))
  } catch {
    // best-effort
  }
}

/** Fetch a single game from the server */
export async function fetchGameFromServer(gameKey: Hex): Promise<OffchainBattleGame | null> {
  if (typeof window === 'undefined') return null
  try {
    const res = await fetch(`${API_BASE}/${gameKey}`)
    if (!res.ok) return null
    const { game } = await res.json()
    return game ? deserialiseGame(game) : null
  } catch {
    return null
  }
}

/** Fetch all games from the server */
export async function fetchAllGamesFromServer(): Promise<OffchainBattleGame[]> {
  if (typeof window === 'undefined') return []
  try {
    const res = await fetch(API_BASE)
    if (!res.ok) return []
    const { games } = await res.json()
    return (games ?? []).map(deserialiseGame)
  } catch {
    return []
  }
}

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
    nonce: string       // contract nonce at signing time (bigint as string)
    signature?: Hex
    permitSignature?: {
      deadline: string  // bigint as string for JSON safety
      v: number
      r: Hex
      s: Hex
    }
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
    
    const data: StorageData = JSON.parse(stored, function (key, value) {
      // Parse bigint values for top-level game fields only.
      // 'deadline' inside permitSignature must stay as string.
      if (key === 'executeAt' || key === 'betAmount' || key === 'disputeWindow') {
        return typeof value === 'string' ? BigInt(value) : value
      }
      // Only convert 'deadline' when the parent is not permitSignature.
      // In JSON.parse reviver, `this` is the parent object.
      if (key === 'deadline' && typeof value === 'string') {
        // permitSignature has v/r/s keys — if parent has 'v', it's a permit
        if (this && typeof this === 'object' && 'v' in this) {
          return value // keep as string
        }
        return BigInt(value)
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
    
    // Sync to server so invite links work across browsers
    syncGameToServer(game)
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
  nonce: string,
  signature?: Hex,
  permitSignature?: { deadline: string; v: number; r: Hex; s: Hex }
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
      nonce,
      signature,
      permitSignature,
      joinedAt: Date.now(),
    }
  } else {
    // Add new participant
    game.participants.push({
      address: participant,
      prediction,
      nonce,
      signature,
      permitSignature,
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

// ═══════════════════════════════════════════════════════
// Series Battle Storage
// ═══════════════════════════════════════════════════════

const SERIES_STORAGE_KEY = 'tokamak-oracle-battle-series'

export type SeriesFormat = 'BEST_OF_3' | 'BEST_OF_5' | 'BEST_OF_7'

export interface SeriesRound {
  roundNumber: number
  gameKey: Hex | null
  status: 'PENDING' | 'RECRUITING' | 'IN_PROGRESS' | 'COMPLETED'
  result?: string
  winningSide?: boolean // true = YES/UP won
}

export interface OffchainBattleSeries {
  seriesId: string
  creator: Hex
  title: string
  prompt: string
  responseFormat: 0 | 1
  betAmount: string // stored as string for JSON safety (wei)
  format: SeriesFormat
  totalRounds: number
  winThreshold: number

  roundInterval: number // seconds between rounds
  firstRoundExecuteAt: string // ISO or seconds string
  disputeWindow: string // seconds string
  maxParticipants?: number

  createdAt: number
  status: 'RECRUITING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

  participants: Array<{
    address: Hex
    wins: number
  }>

  rounds: SeriesRound[]

  score: { yes: number; no: number }
  seriesWinner?: 'YES' | 'NO'
}

interface SeriesStorageData {
  version: number
  series: Record<string, OffchainBattleSeries>
  lastUpdated: number
}

function loadSeriesStorage(): SeriesStorageData {
  if (typeof window === 'undefined') return { version: 1, series: {}, lastUpdated: 0 }
  try {
    const stored = localStorage.getItem(SERIES_STORAGE_KEY)
    if (!stored) return { version: 1, series: {}, lastUpdated: 0 }
    return JSON.parse(stored)
  } catch {
    return { version: 1, series: {}, lastUpdated: 0 }
  }
}

function persistSeriesStorage(data: SeriesStorageData): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(SERIES_STORAGE_KEY, JSON.stringify(data))
}

export function getAllSeries(): OffchainBattleSeries[] {
  return Object.values(loadSeriesStorage().series)
}

export function getSeries(seriesId: string): OffchainBattleSeries | null {
  return loadSeriesStorage().series[seriesId] ?? null
}

export function saveSeries(series: OffchainBattleSeries): void {
  const data = loadSeriesStorage()
  data.series[series.seriesId] = series
  data.lastUpdated = Date.now()
  persistSeriesStorage(data)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('battleSeriesUpdated', { detail: series }))
  }
}

export function deleteSeries(seriesId: string): void {
  const data = loadSeriesStorage()
  delete data.series[seriesId]
  data.lastUpdated = Date.now()
  persistSeriesStorage(data)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('battleSeriesDeleted', { detail: { seriesId } }))
  }
}

export function updateSeriesRound(
  seriesId: string,
  roundNumber: number,
  update: Partial<SeriesRound>,
): OffchainBattleSeries | null {
  const series = getSeries(seriesId)
  if (!series) return null

  const roundIdx = series.rounds.findIndex(r => r.roundNumber === roundNumber)
  if (roundIdx < 0) return null

  series.rounds[roundIdx] = { ...series.rounds[roundIdx], ...update }

  // Recalculate score
  let yesWins = 0
  let noWins = 0
  for (const r of series.rounds) {
    if (r.status === 'COMPLETED' && r.winningSide !== undefined) {
      if (r.winningSide) yesWins++
      else noWins++
    }
  }
  series.score = { yes: yesWins, no: noWins }

  // Check if series is won
  if (yesWins >= series.winThreshold) {
    series.seriesWinner = 'YES'
    series.status = 'COMPLETED'
  } else if (noWins >= series.winThreshold) {
    series.seriesWinner = 'NO'
    series.status = 'COMPLETED'
  }

  saveSeries(series)
  return series
}

export function generateSeriesId(): string {
  return `series-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// ═══════════════════════════════════════════════════════
// Comments & Reactions Storage
// ═══════════════════════════════════════════════════════

const COMMENTS_STORAGE_KEY = 'tokamak-oracle-battle-comments'
const REACTIONS_STORAGE_KEY = 'tokamak-oracle-battle-reactions'

export interface BattleComment {
  id: string
  gameKey: Hex
  author: Hex
  text: string
  createdAt: number
  prediction?: boolean
}

export interface BattleReactions {
  gameKey: Hex
  counts: Record<string, number> // emoji → count
  userReactions: string[] // emojis the current user has toggled
}

export const BATTLE_EMOJIS = ['🔥', '👀', '🎯', '💀', '🚀', '🤔'] as const

function loadComments(): Record<string, BattleComment[]> {
  if (typeof window === 'undefined') return {}
  try {
    const stored = localStorage.getItem(COMMENTS_STORAGE_KEY)
    if (!stored) return {}
    return JSON.parse(stored)
  } catch {
    return {}
  }
}

function persistComments(data: Record<string, BattleComment[]>): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(COMMENTS_STORAGE_KEY, JSON.stringify(data))
}

export function getComments(gameKey: Hex): BattleComment[] {
  const all = loadComments()
  return (all[gameKey] ?? []).sort((a, b) => a.createdAt - b.createdAt)
}

export function addComment(comment: BattleComment): void {
  const all = loadComments()
  if (!all[comment.gameKey]) all[comment.gameKey] = []
  all[comment.gameKey].push(comment)
  // Keep max 50
  if (all[comment.gameKey].length > 50) {
    all[comment.gameKey] = all[comment.gameKey].slice(-50)
  }
  persistComments(all)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('battleCommentAdded', { detail: comment }))
  }
}

export function deleteComment(gameKey: Hex, commentId: string): void {
  const all = loadComments()
  if (!all[gameKey]) return
  all[gameKey] = all[gameKey].filter(c => c.id !== commentId)
  persistComments(all)
}

function loadReactions(): Record<string, BattleReactions> {
  if (typeof window === 'undefined') return {}
  try {
    const stored = localStorage.getItem(REACTIONS_STORAGE_KEY)
    if (!stored) return {}
    return JSON.parse(stored)
  } catch {
    return {}
  }
}

function persistReactions(data: Record<string, BattleReactions>): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(REACTIONS_STORAGE_KEY, JSON.stringify(data))
}

export function getReactions(gameKey: Hex): BattleReactions {
  const all = loadReactions()
  return all[gameKey] ?? { gameKey, counts: {}, userReactions: [] }
}

export function toggleReaction(gameKey: Hex, emoji: string): BattleReactions {
  const all = loadReactions()
  if (!all[gameKey]) {
    all[gameKey] = { gameKey, counts: {}, userReactions: [] }
  }

  const reactions = all[gameKey]
  const idx = reactions.userReactions.indexOf(emoji)
  if (idx >= 0) {
    // Remove
    reactions.userReactions.splice(idx, 1)
    reactions.counts[emoji] = Math.max(0, (reactions.counts[emoji] ?? 1) - 1)
  } else {
    // Add
    reactions.userReactions.push(emoji)
    reactions.counts[emoji] = (reactions.counts[emoji] ?? 0) + 1
  }

  persistReactions(all)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('battleReactionUpdated', { detail: { gameKey, emoji } }))
  }
  return reactions
}