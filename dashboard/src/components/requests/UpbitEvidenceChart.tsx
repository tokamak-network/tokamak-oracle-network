'use client';

import { useMemo } from 'react';
import { TrendingUp, ExternalLink } from 'lucide-react';

interface UpbitEvidenceChartProps {
  queryURI: string;
}

export function UpbitEvidenceChart({ queryURI }: UpbitEvidenceChartProps) {
  const config = useMemo(() => {
    try {
      // Check if it's a JSON string
      if (queryURI.startsWith('{')) {
        const parsed = JSON.parse(queryURI);
        if (parsed.type === 'UPBIT_CANDLE' && parsed.market) {
          return {
            market: parsed.market,
            symbol: parsed.market.replace('KRW-', ''),
            targetPrice: parsed.targetPrice,
            unit: parsed.unit
          };
        }
      }
      return null;
    } catch (e) {
      return null;
    }
  }, [queryURI]);

  if (!config) return null;

  // TradingView symbol format: UPBIT:BTCKRW
  const tvSymbol = `UPBIT:${config.symbol}KRW`;

  return (
    <div className="glass-card overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-200">Market Evidence: {config.market}</h3>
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
      
      <div className="h-[300px] w-full bg-slate-900/50 relative">
        <iframe
          src={`https://s.tradingview.com/widgetembed/?frameElementId=tradingview_762e1&symbol=${tvSymbol}&interval=${config.unit}&hidesidetoolbar=1&hidetoptoolbar=1&symboledit=1&saveimage=1&toolbarbg=f1f3f6&studies=%5B%5D&theme=dark&style=1&timezone=Asia%2FSeoul&withdateranges=1&studies_overrides=%7B%7D&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=kr&utm_source=localhost&utm_medium=widget&utm_campaign=chart&utm_term=${tvSymbol}`}
          style={{ width: '100%', height: '100%', border: 'none' }}
        />
        
        {/* Target Price Overlay (Simulated) */}
        <div className="absolute top-4 right-4 z-10 px-3 py-1.5 rounded bg-slate-900/90 border border-slate-700/50 shadow-xl backdrop-blur-sm">
          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-tight">Oracle Target Price</p>
          <p className="text-sm font-bold text-brand-light tabular-nums">
            ₩{config.targetPrice.toLocaleString('ko-KR')}
          </p>
        </div>
      </div>
      
      <div className="px-4 py-3 bg-slate-900/30 text-[11px] text-slate-400 leading-relaxed">
        Agents fetch <span className="text-slate-200 font-medium">{config.unit}m candle</span> data at the specified timestamp. 
        If the close price is <span className="text-emerald-400">≥ ₩{config.targetPrice.toLocaleString()}</span>, the result is <span className="text-emerald-400 font-bold">UP</span>.
      </div>
    </div>
  );
}
