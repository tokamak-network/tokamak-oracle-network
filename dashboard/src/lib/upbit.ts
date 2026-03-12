/**
 * Upbit candle preset utilities
 */

/** Supported candle intervals (minutes) */
export const CANDLE_UNITS = [5, 10, 15, 30, 60, 240] as const;
export type CandleUnit = (typeof CANDLE_UNITS)[number];

export const CANDLE_UNIT_LABELS: Record<CandleUnit, string> = {
  5: '5m candle',
  10: '10m candle',
  15: '15m candle',
  30: '30m candle',
  60: '1h candle',
  240: '4h candle',
};

export interface UpbitMarket {
  market: string;
  korean_name: string;
  english_name: string;
}

export interface CandleTimeSlot {
  /** Candle close time (UTC) */
  closeTime: Date;
  /** Label for display */
  label: string;
  /** Seconds from now until candle close */
  secondsFromNow: number;
}

export interface UpbitPresetPayload {
  preset: 'upbit-candle';
  market: string;
  unit: CandleUnit;
  targetTime: string; // ISO 8601 UTC
  targetPrice: number;
  usePreviousCloseAsTarget?: boolean;
  responseFormat: 'UP_DOWN';
  instruction: string;
}

export interface UpbitTicker {
  market: string;
  trade_price: number;       // Current price (last trade)
  opening_price: number;     // Open price
  high_price: number;        // High price
  low_price: number;         // Low price
  prev_closing_price: number; // Previous close price
  signed_change_rate: number; // Signed change rate
}

/**
 * Fetch the current ticker (trade price) for one or more markets.
 * @param markets Comma-separated market codes, e.g. "KRW-BTC" or "KRW-BTC,KRW-ETH"
 * @returns Array of ticker data
 */
export async function fetchUpbitTicker(markets: string): Promise<UpbitTicker[]> {
  const res = await fetch(`https://api.upbit.com/v1/ticker?markets=${encodeURIComponent(markets)}`);
  if (!res.ok) throw new Error('Failed to fetch Upbit ticker');
  return res.json();
}

/**
 * Fetch available markets from Upbit API (KRW pairs only).
 */
export async function fetchUpbitMarkets(): Promise<UpbitMarket[]> {
  const res = await fetch('https://api.upbit.com/v1/market/all?is_details=false');
  if (!res.ok) throw new Error('Failed to fetch Upbit markets');
  const data: UpbitMarket[] = await res.json();
  // Filter to KRW markets only and sort alphabetically
  return data
    .filter((m) => m.market.startsWith('KRW-'))
    .sort((a, b) => a.market.localeCompare(b.market));
}

/**
 * Align a Date down to the nearest candle boundary.
 * e.g. 21:38 with 5-min unit → 21:35
 */
function alignToCandleBoundary(date: Date, unitMinutes: number): Date {
  const d = new Date(date);
  const totalMinutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  const aligned = Math.floor(totalMinutes / unitMinutes) * unitMinutes;
  d.setUTCHours(Math.floor(aligned / 60), aligned % 60, 0, 0);
  return d;
}

/**
 * Generate 10 upcoming candle close times for a given unit.
 * A candle "closes" at the boundary, so the first future close is
 * the next aligned time after now.
 */
export function generateCandleTimeSlots(
  now: Date,
  unitMinutes: CandleUnit,
  count: number = 10,
): CandleTimeSlot[] {
  const slots: CandleTimeSlot[] = [];
  const aligned = alignToCandleBoundary(now, unitMinutes);
  // Next close = aligned + unitMinutes (if aligned <= now, which it always is)
  let next = new Date(aligned.getTime() + unitMinutes * 60 * 1000);

  for (let i = 0; i < count; i++) {
    const secondsFromNow = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
    const label = formatSlotLabel(next, secondsFromNow);
    slots.push({ closeTime: new Date(next), label, secondsFromNow });
    next = new Date(next.getTime() + unitMinutes * 60 * 1000);
  }

  return slots;
}

function formatSlotLabel(date: Date, secondsFromNow: number): string {
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateStr = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

  const duration = formatDurationShort(secondsFromNow);
  return `${dateStr} ${timeStr} (+${duration})`;
}

function formatDurationShort(s: number): string {
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

/**
 * Build the preset payload (queryURI JSON) for an Upbit candle oracle request.
 * Agents will compare the candle close price against targetPrice and return UP or DOWN.
 */
export function buildUpbitPresetPayload(
  market: string,
  unit: CandleUnit,
  slot: CandleTimeSlot,
  targetPrice: number,
  usePreviousCloseAsTarget: boolean = false,
): UpbitPresetPayload {
  const targetTime = slot.closeTime.toISOString();
  let instruction: string;

  if (usePreviousCloseAsTarget) {
    instruction = `Fetch the Upbit ${unit}-minute candle for ${market} closing at ${targetTime}. Compare its close price against the close price of the immediately PREVIOUS candle. If it is greater than or equal to the previous close, answer UP. Otherwise, answer DOWN.`;
  } else {
    instruction = `Fetch the Upbit ${unit}-minute candle for ${market} closing at ${targetTime}. If the close price is greater than or equal to ${targetPrice}, answer UP. If it is below ${targetPrice}, answer DOWN.`;
  }

  return {
    preset: 'upbit-candle',
    market,
    unit,
    targetTime,
    targetPrice,
    usePreviousCloseAsTarget,
    responseFormat: 'UP_DOWN',
    instruction,
  };
}

/**
 * Compute the recommended startTime and deadline for a candle preset.
 * - startTime: candle close time + buffer (to ensure the candle is finalized in the Upbit API)
 * - deadline: startTime + 2 minutes (time for agents to fetch and respond)
 * - disputeWindow: 60 seconds
 *
 * The CANDLE_API_BUFFER accounts for the delay between a candle's nominal
 * close time and when the Upbit REST API actually makes the finalized
 * candle data available. Without this buffer, agents executing at exactly
 * the close time may receive the *previous* candle instead.
 *
 * Returns seconds-from-now values.
 */
export function computePresetTimings(slot: CandleTimeSlot) {
  const CANDLE_API_BUFFER = 10; // 10 seconds buffer for Upbit API candle finalization
  const AGENT_RESPONSE_WINDOW = 120; // 2 minutes for agents to respond
  const DISPUTE_WINDOW = 60; // 1 minute dispute window

  return {
    startTimeSeconds: slot.secondsFromNow + CANDLE_API_BUFFER,
    deadlineSeconds: slot.secondsFromNow + CANDLE_API_BUFFER + AGENT_RESPONSE_WINDOW,
    disputeWindowSeconds: DISPUTE_WINDOW,
  };
}
