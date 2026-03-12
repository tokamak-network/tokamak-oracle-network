import { NextRequest, NextResponse } from 'next/server'

/**
 * In-memory game storage (shared across all requests within the same server process).
 * For a local dev environment this is sufficient.
 * Games survive as long as the Next.js dev server is running.
 */

// Global store: gameKey → serialised game JSON
const gameStore: Map<string, string> = (globalThis as any).__battleGameStore ??= new Map<string, string>()

// ---------- GET /api/battle/games ----------
export async function GET() {
  const games = Array.from(gameStore.values()).map(raw => JSON.parse(raw))
  return NextResponse.json({ games })
}

// ---------- POST /api/battle/games ----------
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { game } = body

    if (!game?.gameKey) {
      return NextResponse.json({ error: 'gameKey is required' }, { status: 400 })
    }

    gameStore.set(game.gameKey, JSON.stringify(game))
    return NextResponse.json({ ok: true, gameKey: game.gameKey })
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
}
