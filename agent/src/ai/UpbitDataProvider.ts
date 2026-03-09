import type { UpbitCandlePreset } from '../types/oracle.js';
import pino from 'pino';

const logger = pino({ name: 'UpbitDataProvider' });

export interface UpbitCandleResponse {
  market: string;
  candle_date_time_utc: string;
  candle_date_time_kst: string;
  opening_price: number;
  high_price: number;
  low_price: number;
  trade_price: number;
  timestamp: number;
  candle_acc_trade_price: number;
  candle_acc_trade_volume: number;
  unit: number;
}

/**
 * Fetch candle data from Upbit API.
 * This is a deterministic data provider — all agents calling the same
 * endpoint with the same parameters will receive identical results.
 *
 * IMPORTANT: The candle must be *closed* (finalized) before we use its data.
 * If the target candle is not yet available, we poll until it appears or
 * a timeout is reached.
 */
export class UpbitDataProvider {
  private static readonly BASE_URL = 'https://api.upbit.com/v1/candles/minutes';

  /** Max retries for transient HTTP errors within a single fetch attempt. */
  private static readonly HTTP_MAX_RETRIES = 3;
  private static readonly HTTP_RETRY_DELAY_MS = 2000;

  /** Max time (ms) to wait for the target candle to become available after startTime. */
  private static readonly CANDLE_POLL_TIMEOUT_MS = 30_000; // 30 seconds
  /** Interval (ms) between poll attempts while waiting for candle to close. */
  private static readonly CANDLE_POLL_INTERVAL_MS = 3_000; // 3 seconds

  /**
   * Compute the expected `candle_date_time_utc` string for the target candle.
   *
   * Upbit convention: a 5-minute candle covering 09:30–09:35 is labelled with
   * its *opening* time: `"2026-03-08T09:30:00"`.
   * Our preset's `targetTime` is the *close* time: `"2026-03-08T09:35:00.000Z"`.
   *
   * So: expectedOpenTime = targetTime − (unit × 60 000) ms
   */
  static computeExpectedCandleTime(targetTime: string, unitMinutes: number): string {
    const closeMs = new Date(targetTime).getTime();
    const openMs = closeMs - unitMinutes * 60 * 1000;
    const d = new Date(openMs);

    // Format to match Upbit's `candle_date_time_utc`: "yyyy-MM-ddTHH:mm:ss"
    const yyyy = d.getUTCFullYear();
    const MM = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const HH = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    const ss = String(d.getUTCSeconds()).padStart(2, '0');
    return `${yyyy}-${MM}-${dd}T${HH}:${mm}:${ss}`;
  }

  /**
   * Fetch the candle that closes at the specified targetTime.
   *
   * This method **validates** that the returned candle is the correct one
   * (matching the expected candle_date_time_utc). If the candle is not yet
   * closed by the Upbit API, it polls with backoff up to CANDLE_POLL_TIMEOUT_MS.
   */
  async fetchCandle(preset: UpbitCandlePreset): Promise<{ current: UpbitCandleResponse; previous?: UpbitCandleResponse }> {
    const { market, unit, targetTime, usePreviousCloseAsTarget } = preset;

    const expectedCandleTime = UpbitDataProvider.computeExpectedCandleTime(targetTime, unit);
    logger.info(
      { market, unit, targetTime, expectedCandleTime, usePreviousCloseAsTarget },
      'Fetching Upbit candle (will validate candle time)',
    );

    const pollStart = Date.now();
    let pollAttempt = 0;

    while (true) {
      pollAttempt++;

      try {
        const candles = await this.fetchAttempt(market, unit, targetTime, usePreviousCloseAsTarget ? 2 : 1);
        const candle = candles[0];

        // ── Validate: is this the correct (closed) candle? ──
        if (candle.candle_date_time_utc === expectedCandleTime) {
          logger.info(
            { market, targetTime, candleTime: candle.candle_date_time_utc, pollAttempt },
            'Target candle confirmed closed — using data',
          );
          return {
            current: candle,
            previous: candles[1], // might be undefined if count was 1
          };
        }

        // Wrong candle returned — the target candle hasn't closed yet.
        const elapsed = Date.now() - pollStart;
        if (elapsed >= UpbitDataProvider.CANDLE_POLL_TIMEOUT_MS) {
          // Timeout: log the discrepancy and fail rather than using wrong data
          const errMsg =
            `Target candle not available after ${elapsed}ms polling. ` +
            `Expected candle_date_time_utc="${expectedCandleTime}", ` +
            `got="${candle.candle_date_time_utc}". ` +
            `The candle may not have closed yet.`;
          logger.error({ market, targetTime, expectedCandleTime, got: candle.candle_date_time_utc }, errMsg);
          throw new Error(errMsg);
        }

        logger.info(
          {
            market,
            targetTime,
            expectedCandleTime,
            got: candle.candle_date_time_utc,
            pollAttempt,
            elapsedMs: elapsed,
          },
          'Target candle not yet closed — polling again...',
        );

        await this.sleep(UpbitDataProvider.CANDLE_POLL_INTERVAL_MS);
      } catch (err: any) {
        // If it's our own timeout error, re-throw immediately
        if (err.message?.includes('Target candle not available')) {
          throw err;
        }

        // Transient fetch error — check if we still have time to retry
        const elapsed = Date.now() - pollStart;
        if (elapsed >= UpbitDataProvider.CANDLE_POLL_TIMEOUT_MS) {
          throw err;
        }

        logger.warn(
          { err: err.message, pollAttempt, elapsedMs: elapsed },
          'Fetch error during candle poll, retrying...',
        );
        await this.sleep(UpbitDataProvider.CANDLE_POLL_INTERVAL_MS);
      }
    }
  }

  /**
   * HTTP fetch attempt with internal retries for transient errors.
   * Returns array of candles.
   */
  private async fetchAttempt(
    market: string,
    unit: number,
    targetTime: string,
    count: number = 1,
  ): Promise<UpbitCandleResponse[]> {
    const to = targetTime.replace('Z', '').replace(/\.\d+$/, '');
    const url = `${UpbitDataProvider.BASE_URL}/${unit}?market=${encodeURIComponent(market)}&to=${encodeURIComponent(to)}&count=${count}`;

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= UpbitDataProvider.HTTP_MAX_RETRIES; attempt++) {
      try {
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
        });

        if (!response.ok) {
          const body = await response.text();
          throw new Error(`Upbit API error: ${response.status} ${response.statusText} — ${body}`);
        }

        const data: UpbitCandleResponse[] = (await response.json()) as UpbitCandleResponse[];

        if (!data || data.length === 0) {
          throw new Error(`No candle data returned for ${market} at ${targetTime}`);
        }

        return data;
      } catch (err: any) {
        lastError = err;
        if (attempt < UpbitDataProvider.HTTP_MAX_RETRIES) {
          logger.warn(
            { err: err.message, attempt, maxRetries: UpbitDataProvider.HTTP_MAX_RETRIES },
            'HTTP fetch failed, retrying...',
          );
          await this.sleep(UpbitDataProvider.HTTP_RETRY_DELAY_MS);
        }
      }
    }

    throw lastError || new Error('Failed to fetch Upbit candle data');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
