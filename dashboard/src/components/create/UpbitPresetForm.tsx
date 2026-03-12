'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  Clock,
  Search,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  RefreshCw,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { shortenHash } from '@/lib/utils';
import { useCreateRequest } from '@/hooks/useCreateRequest';
import { useNetworkStats } from '@/hooks/useNetworkStats';
import { useAccount } from 'wagmi';
import {
  CANDLE_UNITS,
  CANDLE_UNIT_LABELS,
  fetchUpbitMarkets,
  fetchUpbitTicker,
  generateCandleTimeSlots,
  buildUpbitPresetPayload,
  computePresetTimings,
  type CandleUnit,
  type CandleTimeSlot,
  type UpbitMarket,
} from '@/lib/upbit';

/** Popular markets shown at top */
const POPULAR_MARKETS = [
  'KRW-BTC',
  'KRW-ETH',
  'KRW-XRP',
  'KRW-SOL',
  'KRW-DOGE',
  'KRW-ADA',
];

export function UpbitPresetForm() {
  const { isConnected } = useAccount();
  const stats = useNetworkStats();
  const { 
    createRequest, 
    approveTon, 
    isAllowanceSufficient, 
    hash, 
    isPending, 
    isConfirming, 
    isSuccess, 
    error 
  } = useCreateRequest();

  // Market selection
  const [markets, setMarkets] = useState<UpbitMarket[]>([]);
  const [marketsLoading, setMarketsLoading] = useState(true);
  const [marketSearch, setMarketSearch] = useState('');
  const [selectedMarket, setSelectedMarket] = useState('KRW-BTC');

  // Candle unit
  const [selectedUnit, setSelectedUnit] = useState<CandleUnit>(5);

  // Time slot selection (use timestamp to remain stable when list refreshes)
  const [selectedSlotTime, setSelectedSlotTime] = useState<number | null>(null);

  // Quorum
  const [quorum, setQuorum] = useState(4);
  const activeAgents = Number(stats.activeAgents || 0);

  // Time slots - regenerate when unit changes
  const [now, setNow] = useState(() => new Date());
  
  // Update "now" every second for precise filtering
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const timeSlots = useMemo(() => {
    const allSlots = generateCandleTimeSlots(now, selectedUnit, 15);
    // Filter out slots that are less than 60 seconds away to ensure tx can be mined
    // and keep 10 slots
    return allSlots.filter(s => s.closeTime.getTime() > now.getTime() + 60000).slice(0, 10);
  }, [selectedUnit]); 

  // Filter for the actual display with 1s precision
  const visibleSlots = useMemo(() => {
    return timeSlots.filter(s => s.closeTime.getTime() > now.getTime() + 45000);
  }, [timeSlots, now]);

  // Fetch markets
  useEffect(() => {
    fetchUpbitMarkets()
      .then(setMarkets)
      .catch(() => setMarkets([]))
      .finally(() => setMarketsLoading(false));
  }, []);

  // Filter markets by search term
  const filteredMarkets = useMemo(() => {
    if (!marketSearch.trim()) return markets;
    const q = marketSearch.toLowerCase();
    return markets.filter(
      (m) =>
        m.market.toLowerCase().includes(q) ||
        m.korean_name.toLowerCase().includes(q) ||
        m.english_name.toLowerCase().includes(q),
    );
  }, [markets, marketSearch]);

  // Reset slot when unit changes
  useEffect(() => {
    setSelectedSlotTime(null);
  }, [selectedUnit]);

  const selectedSlot = useMemo(() => 
    selectedSlotTime ? timeSlots.find(s => s.closeTime.getTime() === selectedSlotTime) : null
  , [selectedSlotTime, timeSlots]);

  const handleRefreshSlots = () => {
    setNow(new Date());
    setSelectedSlotTime(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;

    if (!isAllowanceSufficient) {
      approveTon();
      return;
    }

    const payload = buildUpbitPresetPayload(
      selectedMarket, 
      selectedUnit, 
      selectedSlot, 
      0, 
      true
    );
    const startTimeUnix = Math.floor(selectedSlot.closeTime.getTime() / 1000);
    const deadlineUnix = startTimeUnix + 120; // 2 min window for agents

    createRequest({
      prompt: JSON.stringify(payload),
      responseFormat: 'UP_DOWN',
      quorumRequired: quorum,
      startTime: startTimeUnix,
      deadline: deadlineUnix,
      disputeWindowSeconds: 60,
    });
  };

  // Determine market display name
  const selectedMarketInfo = markets.find((m) => m.market === selectedMarket);
  const marketDisplayName = selectedMarketInfo
    ? `${selectedMarketInfo.market} (${selectedMarketInfo.english_name})`
    : selectedMarket;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Info banner */}
      <div className="glass-card p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-brand mt-0.5 flex-shrink-0" />
        <div className="text-xs text-slate-400 leading-relaxed">
          <p>
            <span className="text-slate-200 font-medium">
              Upbit Candle Preset:
            </span>{' '}
            If the Upbit exchange candle close price is <strong className="text-brand">previous candle close</strong> or above,{' '}
            <strong className="text-emerald-400">UP</strong>, if below,{' '}
            <strong className="text-rose-400">DOWN</strong>the agents
            reach consensus.
          </p>
        </div>
      </div>

      {/* Step 1: Market Selection */}
      <div className="glass-card p-5 space-y-4">
        <label className="input-label flex items-center gap-2">
          <TrendingUp className="w-3.5 h-3.5 text-brand" />
          1. Select Market
        </label>
        <div className="flex flex-wrap gap-2">
          {POPULAR_MARKETS.map((market) => (
            <button
              key={market}
              type="button"
              onClick={() => {
                setSelectedMarket(market);
                setMarketSearch('');
              }}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150',
                selectedMarket === market
                  ? 'bg-brand/20 border-brand/50 text-brand shadow-sm shadow-brand/10'
                  : 'bg-slate-800/60 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:text-slate-300',
              )}
            >
              {market.replace('KRW-', '')}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            value={marketSearch}
            onChange={(e) => setMarketSearch(e.target.value)}
            placeholder="Search market (e.g. ETH, BTC, Solana...)"
            className="input-field pl-9"
          />
        </div>
        {marketSearch.trim() && (
          <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-700/50 bg-slate-900/80">
            {marketsLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
              </div>
            ) : filteredMarkets.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-3">
                No results found
              </p>
            ) : (
              filteredMarkets.map((m) => (
                <button
                  key={m.market}
                  type="button"
                  onClick={() => {
                    setSelectedMarket(m.market);
                    setMarketSearch('');
                  }}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-800/60 transition-colors',
                    selectedMarket === m.market
                      ? 'text-brand bg-brand/5'
                      : 'text-slate-300',
                  )}
                >
                  <span className="font-mono font-semibold">{m.market}</span>
                  <span className="text-slate-500">{m.korean_name}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Step 2: Candle Interval */}
      <div className="glass-card p-5 space-y-4">
        <label className="input-label flex items-center gap-2">
          <BarChart3 className="w-3.5 h-3.5 text-brand" />
          2. Candle Interval
        </label>
        <div className="grid grid-cols-3 gap-2">
          {CANDLE_UNITS.map((unit) => (
            <button
              key={unit}
              type="button"
              onClick={() => setSelectedUnit(unit)}
              className={cn(
                'px-3 py-2.5 rounded-lg text-xs font-semibold border transition-all duration-150 text-center',
                selectedUnit === unit
                  ? 'bg-brand/20 border-brand/50 text-brand shadow-sm shadow-brand/10'
                  : 'bg-slate-800/60 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:text-slate-300',
              )}
            >
              {CANDLE_UNIT_LABELS[unit]}
            </button>
          ))}
        </div>
      </div>

      {/* Step 3: Time Slot */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <label className="input-label flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-brand" />
            3. Select Candle Close Time
          </label>
          <button
            type="button"
            onClick={handleRefreshSlots}
            className="flex items-center gap-1 px-2 py-1 text-[10px] text-slate-500 hover:text-slate-300 rounded border border-slate-700/50 transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> Refresh
          </button>
        </div>
        <p className="text-[11px] text-slate-500 -mt-2">
          When the candle closes at the selected time, agents will fetch the data.
        </p>
        <div className="space-y-1.5">
          {visibleSlots.map((slot, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedSlotTime(slot.closeTime.getTime())}
              className={cn(
                'w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs border transition-all duration-150',
                selectedSlotTime === slot.closeTime.getTime()
                  ? 'bg-brand/15 border-brand/40 text-brand shadow-sm shadow-brand/10'
                  : 'bg-slate-800/40 border-slate-700/40 text-slate-400 hover:border-slate-600 hover:text-slate-300',
              )}
            >
              <span className="font-mono font-medium">{slot.closeTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-700/50">+{formatDuration(Math.max(0, Math.floor((slot.closeTime.getTime() - now.getTime()) / 1000)))}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 4: Parameters */}
      <div className="glass-card p-5 space-y-4">
        <label className="input-label flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-brand" />
          4. Parameter Settings
        </label>
        <div className="max-w-xs">
          <label className="text-[11px] text-slate-500 mb-1.5 block">Quorum Required</label>
          <input
            type="number"
            value={quorum}
            onChange={(e) => setQuorum(Number(e.target.value))}
            min={1}
            max={activeAgents || 10}
            className="input-field"
          />
        </div>
      </div>

      {/* Fee Info */}
      <div className="glass-card p-4 border-brand/20 bg-brand/5 flex items-center gap-3">
        <ShieldCheck className="w-5 h-5 text-brand" />
        <div className="text-xs">
          <p className="text-slate-200 font-bold">Oracle Creation Fee: 10 TOKAMAK</p>
          <p className="text-slate-500">10 TOKAMAK is deducted at creation and sent to the treasury.</p>
        </div>
      </div>

      {/* Submit */}
      {!isConnected ? (
        <div className="glass-card p-5 text-center text-sm text-slate-400">
          Wallet not connected
        </div>
      ) : (
        <button
          type="submit"
          disabled={isPending || isConfirming || !selectedSlot}
          className="btn-primary w-full flex items-center justify-center gap-2 py-3"
        >
          {isPending || isConfirming ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing...
            </>
          ) : !isAllowanceSufficient ? (
            <>Approve 10 TOKAMAK</>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Create Upbit Candle Request
            </>
          )}
        </button>
      )}

      {/* Tx Status */}
      {isSuccess && hash && (
        <div className="glass-card p-4 border-emerald-500/20 bg-emerald-500/5 text-xs">
          <p className="text-emerald-400 font-medium">Request created successfully!</p>
          <p className="text-slate-500 mt-1 font-mono">{hash}</p>
        </div>
      )}
      {error && (
        <div className="glass-card p-4 border-rose-500/20 bg-rose-500/5 text-xs text-rose-400">
          {(error as Error).message?.slice(0, 100)}...
        </div>
      )}
    </form>
  );
}

function formatDuration(s: number): string {
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (sec > 0) parts.push(`${sec}s`);
  return parts.join(' ');
}
