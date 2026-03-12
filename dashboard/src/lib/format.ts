import { formatEther } from 'viem';
import { CANDLE_UNIT_LABELS, type CandleUnit } from '@/lib/upbit';

export function formatTON(wei: bigint | undefined, decimals = 1): string {
  if (wei === undefined || wei === null) return '0';
  const val = Number(formatEther(wei));
  if (val === 0) return '0';
  if (val < 0.01) return '<0.01';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatTimestamp(ts: bigint | number | undefined): string {
  if (!ts) return '—';
  const date = new Date(Number(ts) * 1000);
  return date.toLocaleString('en-US', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function timeAgo(ts: bigint | number | undefined): string {
  if (!ts) return '—';
  const now = Date.now() / 1000;
  const diff = now - Number(ts);
  if (diff < 0) return 'just now';
  if (diff < 60) return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function remainingTime(deadline: bigint | number | undefined): {
  total: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
} {
  if (!deadline) return { total: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  const now = Date.now() / 1000;
  const remaining = Number(deadline) - now;
  if (remaining <= 0) return { total: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  return {
    total: remaining,
    hours: Math.floor(remaining / 3600),
    minutes: Math.floor((remaining % 3600) / 60),
    seconds: Math.floor(remaining % 60),
    expired: false,
  };
}

export const REQUEST_STATUS_LABELS: Record<number, string> = {
  0: 'Pending',
  1: 'Submitted',
  2: 'Disputed',
  3: 'Finalized',
  4: 'Failed',
};

export const DISPUTE_STATUS_LABELS: Record<number, string> = {
  0: 'Active',
  1: 'Original Wins',
  2: 'Challenger Wins',
  3: 'Expired',
};

/**
 * Decode ABI-encoded bytes (abi.encode(string)) into a plain string.
 * Returns empty string on failure or when the input is empty / '0x'.
 */
export function decodeResultBytes(hex: string): string {
  try {
    if (!hex || hex === '0x') return '';
    const raw = hex.startsWith('0x') ? hex.slice(2) : hex;
    if (raw.length < 128) return '';
    const len = parseInt(raw.slice(64, 128), 16);
    const bytes = raw.slice(128, 128 + len * 2);
    return decodeURIComponent(bytes.replace(/(.{2})/g, '%$1'));
  } catch {
    return hex || '';
  }
}

export interface QuerySummary {
  /** 'upbit-candle' | 'custom' */
  type: 'upbit-candle' | 'custom';
  /** Human-readable one-line summary */
  label: string;
  /** Extra metadata for Upbit preset */
  market?: string;
  unit?: string;
  targetTime?: string;
}

/**
 * Parse a queryURI and return a human-readable summary.
 *
 * - Upbit preset JSON → "KRW-BTC · 5m candle · 03/08 21:35"
 * - Plain text prompt  → first N characters truncated
 */
export function summarizeQuery(queryURI: string, maxLen = 60): QuerySummary {
  try {
    const parsed = JSON.parse(queryURI);
    if (parsed && parsed.preset === 'upbit-candle') {
      const market: string = parsed.market || '?';
      const unit = CANDLE_UNIT_LABELS[parsed.unit as CandleUnit] || `${parsed.unit}m candle`;
      let timeStr = '';
      if (parsed.targetTime) {
        const d = new Date(parsed.targetTime);
        timeStr = d.toLocaleString('en-US', {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
      }
      return {
        type: 'upbit-candle',
        label: [market, unit, timeStr].filter(Boolean).join(' · '),
        market,
        unit,
        targetTime: timeStr,
      };
    }
  } catch {
    // Not JSON — treat as plain text
  }

  const trimmed = queryURI.trim();
  const label = trimmed.length > maxLen ? trimmed.slice(0, maxLen) + '…' : trimmed;
  return { type: 'custom', label };
}
