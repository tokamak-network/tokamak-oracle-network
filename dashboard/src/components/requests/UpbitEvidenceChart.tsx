'use client';

import { useMemo, useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, ExternalLink, Loader2, BarChart3, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CANDLE_UNIT_LABELS, type CandleUnit, fetchUpbitTicker } from '@/lib/upbit';

interface UpbitEvidenceChartProps {
  queryURI: string;
  /** Current result string (e.g. "UP" or "DOWN"). Shown when available. */
  currentResult?: string;
}

interface PresetConfig {
  market: string;
  symbol: string;
  unit: number;
  targetPrice: number;
  targetTime?: string;
  usePreviousCloseAsTarget?: boolean;
}

export function UpbitEvidenceChart({ queryURI, currentResult }: UpbitEvidenceChartProps) {
  const config = useMemo<PresetConfig | null>(() => {
    try {
      if (!queryURI.startsWith('{')) return null;
      const parsed = JSON.parse(queryURI);
      if (parsed?.preset === 'upbit-candle' && parsed.market) {
        return {
          market: parsed.market,
          symbol: parsed.market.replace('KRW-', ''),
          unit: parsed.unit,
          targetPrice: parsed.targetPrice ?? 0,
          targetTime: parsed.targetTime,
          usePreviousCloseAsTarget: parsed.usePreviousCloseAsTarget ?? false,
        };
      }
      return null;
    } catch {
      return null;
    }
  }, [queryURI]);

  // Fetch current ticker for live price display
  const [ticker, setTicker] = useState<{ trade_price: number } | null>(null);
  const [tickerLoading, setTickerLoading] = useState(false);

  useEffect(() => {
    if (!config) return;
    setTickerLoading(true);
    fetchUpbitTicker(config.market)
      .then((data) => {
        if (data && data.length > 0) setTicker(data[0]);
      })
      .catch(() => {})
      .finally(() => setTickerLoading(false));

    // Refresh every 10s
    const interval = setInterval(() => {
      fetchUpbitTicker(config.market)
        .then((data) => {
          if (data && data.length > 0) setTicker(data[0]);
        })
        .catch(() => {});
    }, 10_000);

    return () => clearInterval(interval);
  }, [config?.market]);

  if (!config) return null;

  const tvSymbol = `UPBIT:${config.symbol}KRW`;
  const unitLabel = CANDLE_UNIT_LABELS[config.unit as CandleUnit] || `${config.unit}m candle`;

  const hasFixedTarget = !config.usePreviousCloseAsTarget && config.targetPrice > 0;
  const isDynamic = config.usePreviousCloseAsTarget;

  // Determine target time display
  let targetTimeDisplay = '';
  if (config.targetTime) {
    try {
      const d = new Date(config.targetTime);
      targetTimeDisplay = d.toLocaleString('en-US', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    } catch {}
  }

  return (
    <div className="glass-card overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-slate-200">
            Upbit Candle Preset: {config.market}
          </h3>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/60 text-slate-400 font-mono">
            {unitLabel}
          </span>
        </div>
        <a
          href={`https://upbit.com/exchange?code=CRIX.UPBIT.${config.market}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-slate-500 hover:text-brand flex items-center gap-1 transition-colors"
        >
          View on Upbit <ExternalLink className="w-2.5 h-2.5" />
        </a>
      </div>

      {/* Chart */}
      <div className="h-[300px] w-full bg-slate-900/50 relative">
        <iframe
          src={`https://s.tradingview.com/widgetembed/?frameElementId=tradingview_762e1&symbol=${tvSymbol}&interval=${config.unit}&hidesidetoolbar=1&hidetoptoolbar=1&symboledit=1&saveimage=1&toolbarbg=f1f3f6&studies=%5B%5D&theme=dark&style=1&timezone=Asia%2FSeoul&withdateranges=1&studies_overrides=%7B%7D&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=kr&utm_source=localhost&utm_medium=widget&utm_campaign=chart&utm_term=${tvSymbol}`}
          style={{ width: '100%', height: '100%', border: 'none' }}
        />

        {/* Live Price + Target Overlay */}
        <div className="absolute top-3 right-3 z-10 space-y-2">
          {/* Current price */}
          {ticker && (
            <div className="px-3 py-1.5 rounded bg-slate-900/90 border border-slate-700/50 shadow-xl backdrop-blur-sm">
              <p className="text-[10px] text-slate-500 font-medium uppercase tracking-tight">
                Current Price
              </p>
              <p className="text-sm font-bold text-slate-200 tabular-nums">
                ₩{ticker.trade_price.toLocaleString('en-US')}
              </p>
            </div>
          )}
          {tickerLoading && !ticker && (
            <div className="px-3 py-1.5 rounded bg-slate-900/90 border border-slate-700/50 shadow-xl backdrop-blur-sm flex items-center gap-1.5">
              <Loader2 className="w-3 h-3 animate-spin text-slate-500" />
              <span className="text-[10px] text-slate-500">Loading...</span>
            </div>
          )}

          {/* Fixed target price */}
          {hasFixedTarget && (
            <div className="px-3 py-1.5 rounded bg-slate-900/90 border border-brand/30 shadow-xl backdrop-blur-sm">
              <p className="text-[10px] text-slate-500 font-medium uppercase tracking-tight">
                Target Price
              </p>
              <p className="text-sm font-bold text-brand-light tabular-nums">
                ₩{config.targetPrice.toLocaleString('en-US')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Info Footer */}
      <div className="px-4 py-3 bg-slate-900/30 space-y-2">
        {/* Comparison method explanation */}
        <div className="text-[11px] text-slate-400 leading-relaxed">
          {isDynamic ? (
            <>
              After the{' '}
              <span className="text-slate-200 font-medium">{unitLabel}</span> candle
              closes, the agent compares the close price against the{' '}
              <span className="text-brand font-semibold">previous candle close</span>.
              If{' '}
              <span className="text-emerald-400 font-semibold">≥</span> →{' '}
              <span className="text-emerald-400 font-bold">UP</span>,{' '}
              if <span className="text-rose-400 font-semibold">&lt;</span> →{' '}
              <span className="text-rose-400 font-bold">DOWN</span>.
            </>
          ) : hasFixedTarget ? (
            <>
              The agent fetches the{' '}
              <span className="text-slate-200 font-medium">{unitLabel}</span> candle
              close price. If close{' '}
              <span className="text-emerald-400">
                ≥ ₩{config.targetPrice.toLocaleString()}
              </span>
              {' '}→{' '}
              <span className="text-emerald-400 font-bold">UP</span>, otherwise →{' '}
              <span className="text-rose-400 font-bold">DOWN</span>.
            </>
          ) : (
            <>
              The agent determines the result based on{' '}
              <span className="text-slate-200 font-medium">{unitLabel}</span> candle
              data.
            </>
          )}
        </div>

        {/* Target time */}
        {targetTimeDisplay && (
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span>Reference time:</span>
            <span className="font-mono text-slate-400">{targetTimeDisplay}</span>
          </div>
        )}

        {/* Current result */}
        {currentResult && (
          <div className="flex items-center gap-2 pt-1 border-t border-slate-800/40">
            <span className="text-[10px] text-slate-500 uppercase tracking-tight">
              Result:
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold',
                currentResult === 'UP' || currentResult === 'YES'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
              )}
            >
              {currentResult === 'UP' || currentResult === 'YES' ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {currentResult}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
