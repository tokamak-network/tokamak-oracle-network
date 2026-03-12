import { NextRequest, NextResponse } from 'next/server'

// Reference the same global store
const gameStore: Map<string, string> = (globalThis as any).__battleGameStore ??= new Map<string, string>()

// ---------- GET /api/battle/games/[gameKey] ----------
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ gameKey: string }> }
) {
  const { gameKey } = await params
  const raw = gameStore.get(gameKey)

  if (!raw) {
    return NextResponse.json({ game: null }, { status: 404 })
  }

  return NextResponse.json({ game: JSON.parse(raw) })
}

// ---------- PUT /api/battle/games/[gameKey] ----------
// Used for updating a game (e.g., adding a participant)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ gameKey: string }> }
) {
  const { gameKey } = await params

  try {
    const body = await req.json()
    const { game } = body

    if (!game) {
      return NextResponse.json({ error: 'game data is required' }, { status: 400 })
    }

    // Ensure key consistency
    game.gameKey = gameKey
    gameStore.set(gameKey, JSON.stringify(game))

    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
}

// ---------- DELETE /api/battle/games/[gameKey] ----------
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ gameKey: string }> }
) {
  const { gameKey } = await params
  gameStore.delete(gameKey)
  return NextResponse.json({ ok: true })
}
