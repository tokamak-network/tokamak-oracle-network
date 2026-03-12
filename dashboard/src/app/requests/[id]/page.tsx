'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Shield,
  MessageSquare,
  Bell,
  BellOff,
  Info,
  TrendingUp,
  TrendingDown,
  BarChart3,
} from 'lucide-react';
import { useState, useMemo, useEffect } from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LifecycleStepper } from '@/components/ui/LifecycleStepper';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { VoteTallyBar } from '@/components/ui/VoteTallyBar';
import { AgentNetworkPulse } from '@/components/requests/AgentNetworkPulse';
import { UpbitEvidenceChart } from '@/components/requests/UpbitEvidenceChart';
import { SimulatedAgentLogs } from '@/components/requests/SimulatedAgentLogs';
import { useRequestDetail } from '@/hooks/useRequestDetail';
import { useFinalizeRequest } from '@/hooks/useFinalizeRequest';
import { useSubscription, useSubscriberInfo } from '@/hooks/useSubscription';
import { formatTimestamp, decodeResultBytes } from '@/lib/format';
import { shortenAddress, shortenHash, cn } from '@/lib/utils';
import { CANDLE_UNIT_LABELS, type CandleUnit } from '@/lib/upbit';

/** Parse queryURI and extract Upbit preset config if available */
function parseUpbitPreset(queryURI: string) {
  try {
    if (!queryURI.startsWith('{')) return null;
    const parsed = JSON.parse(queryURI);
    if (parsed?.preset === 'upbit-candle' && parsed.market) {
      return {
        market: parsed.market as string,
        unit: parsed.unit as number,
        targetPrice: (parsed.targetPrice ?? 0) as number,
        targetTime: parsed.targetTime as string | undefined,
        usePreviousCloseAsTarget: (parsed.usePreviousCloseAsTarget ?? false) as boolean,
        instruction: parsed.instruction as string | undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export default function RequestDetailPage() {
  const params = useParams();
  const requestId = Number(params.id);
  const { detail, isLoading } = useRequestDetail(requestId);
  const {
    finalizeRequest,
    isPending: isFinalizePending,
    isConfirming: isFinalizeConfirming,
  } = useFinalizeRequest();
  const {
    subscribe,
    unsubscribe,
    isPending: isSubPending,
    isConfirming: isSubConfirming,
  } = useSubscription();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="w-40 h-6 rounded bg-slate-800 animate-pulse" />
        <div className="glass-card p-6 h-64 animate-pulse" />
      </div>
    );
  }

  const isActive = detail.status < 3;
  const resultString = decodeResultBytes(detail.result);
  const now = BigInt(Math.floor(Date.now() / 1000));
  const isFinalizable =
    detail.status === 1 &&
    detail.disputeDeadline > 0n &&
    now > detail.disputeDeadline;
  const upbitPreset = parseUpbitPreset(detail.queryURI);

  return (
    <div className="space-y-6">
      {/* Back + Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/requests"
            className="p-2 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-slate-400" />
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="page-title">
              Request <span className="text-brand">#{requestId}</span>
            </h1>
            <StatusBadge
              status={detail.status}
              size="md"
              pulse={isActive}
            />
          </div>
        </div>

        {/* Unsubscribe Button (subscribe now requires callback address, handled in Subscribers section) */}
        {detail.status < 3 && detail.isSubscribed && (
          <button
            onClick={() => unsubscribe(requestId)}
            disabled={isSubPending || isSubConfirming}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-150 bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-400/30"
          >
            {isSubPending || isSubConfirming ? (
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Processing...
              </span>
            ) : (
              <>
                <BellOff className="w-4 h-4" />
                Unsubscribe
              </>
            )}
          </button>
        )}
      </div>

      {/* Lifecycle Stepper */}
      <div className="glass-card p-6">
        <LifecycleStepper
          currentStatus={detail.status}
        />
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Query & Result & Network (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upbit Evidence Chart */}
          <UpbitEvidenceChart
            queryURI={detail.queryURI}
            currentResult={resultString || undefined}
          />

          {/* Upbit Reference Price Info (for usePreviousCloseAsTarget) */}
          {upbitPreset && (
            <UpbitReferencePriceCard
              preset={upbitPreset}
              startTime={detail.startTime}
              status={detail.status}
              currentResult={resultString || undefined}
            />
          )}

          <AgentNetworkPulse
            participants={detail.participants}
            quorumRequired={detail.quorumRequired}
            active={detail.status === 0 || detail.status === 1}
          />

          {/* Query */}
          <div className="glass-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-brand" />
              <h3 className="text-sm font-semibold text-slate-200">
                Query / Prompt
              </h3>
            </div>
            <div className="p-4 rounded-lg bg-slate-900/60 border border-slate-800/50">
              {upbitPreset ? (
                <div className="space-y-2">
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {upbitPreset.instruction || detail.queryURI}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/50">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800/60 text-slate-400">
                      Market: {upbitPreset.market}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800/60 text-slate-400">
                      Unit: {CANDLE_UNIT_LABELS[upbitPreset.unit as CandleUnit] || `${upbitPreset.unit}m`}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800/60 text-slate-400">
                      {upbitPreset.usePreviousCloseAsTarget
                        ? 'Target: Previous Close'
                        : `Target: ₩${upbitPreset.targetPrice.toLocaleString('en-US')}`}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                  {detail.queryURI}
                </p>
              )}
            </div>
          </div>

          {/* Submitted Result */}
          {detail.status >= 1 && (
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-semibold text-slate-200">
                  Submitted Result
                </h3>
              </div>
              <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                <p className="text-sm text-emerald-300 font-medium">
                  {resultString || shortenHash(detail.resultHash, 12)}
                </p>
              </div>

              {/* Finalize Button */}
              {isFinalizable && (
                <div className="pt-3 border-t border-slate-800/50">
                  <button
                    onClick={() => finalizeRequest(requestId)}
                    disabled={isFinalizePending || isFinalizeConfirming}
                    className="w-full px-4 py-2.5 rounded-lg bg-brand hover:bg-brand/90 disabled:bg-slate-700 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
                  >
                    {isFinalizePending || isFinalizeConfirming
                      ? 'Processing...'
                      : 'Finalize Result'}
                  </button>
                  <p className="text-[10px] text-slate-500 mt-2 text-center">
                    Finalizing will execute callbacks for all{' '}
                    {detail.subscribers.length} subscribers.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Dispute Section */}
          {detail.dispute && (
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-rose-500" />
                  <h3 className="text-sm font-semibold text-slate-200">
                    Dispute Raised
                  </h3>
                </div>
                <StatusBadge
                  status={detail.dispute.status}
                  type="dispute"
                />
              </div>
              {detail.voteTally && (
                <VoteTallyBar
                  forOriginal={detail.voteTally.forOriginal}
                  forChallenger={detail.voteTally.forChallenger}
                  totalEligible={detail.voteTally.totalEligible}
                />
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          <SimulatedAgentLogs
            requestId={requestId}
            status={detail.status}
            participants={detail.participants}
          />

          {/* Subscription Stats */}
          <div className="glass-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-brand" />
              Subscribers ({detail.subscribers.length})
            </h3>

            <div className="space-y-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
              {detail.subscribers.map((s, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-[11px] p-2 rounded bg-slate-900/50 border border-slate-800/50"
                >
                  <span className="font-mono text-slate-400">
                    {shortenAddress(s, 6)}
                  </span>
                  {s.toLowerCase() ===
                    detail.requester.toLowerCase() && (
                    <span className="px-1.5 py-0.5 rounded bg-brand/10 text-brand text-[9px] font-bold">
                      Creator
                    </span>
                  )}
                </div>
              ))}
              {detail.subscribers.length === 0 && (
                <p className="text-xs text-slate-600 italic">
                  No subscribers yet.
                </p>
              )}
            </div>

            <div className="p-3 rounded-lg bg-slate-900/40 border border-slate-800/40">
              <p className="text-[10px] text-slate-500 leading-relaxed">
                <Info className="w-3 h-3 inline mr-1 text-slate-400" />
                A callback contract address is required for subscription. Fee: 1 TOKAMAK/day.
                On finalization, the fee is deducted and split 50:50 between the designer and agents.
                
              </p>
            </div>

            {/* Subscribe form — only when not yet subscribed */}
            {detail.status < 3 && !detail.isSubscribed && (
              <SubscribeForm requestId={requestId} />
            )}
          </div>

          {/* Request Info */}
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-200 mb-2">
              Details
            </h3>
            <InfoRow
              label="Creator"
              value={shortenAddress(detail.requester, 6)}
              mono
            />
            <InfoRow
              label="Quorum"
              value={`${detail.quorumRequired} agents`}
            />
            <InfoRow
              label="Created"
              value={formatTimestamp(detail.createdAt)}
            />
            <InfoRow
              label="Execution Start"
              value={formatTimestamp(detail.startTime)}
            />
            <InfoRow
              label="Deadline"
              value={formatTimestamp(detail.deadline)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Upbit Reference Price Card ─────────────────────────────── */

function UpbitReferencePriceCard({
  preset,
  startTime,
  status,
  currentResult,
}: {
  preset: {
    market: string;
    unit: number;
    targetPrice: number;
    targetTime?: string;
    usePreviousCloseAsTarget: boolean;
  };
  startTime: bigint;
  status: number;
  currentResult?: string;
}) {
  const [referenceData, setReferenceData] = useState<{
    currentClose: number;
    previousClose: number;
    candleTime: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  // Compute the targetTime for the current cycle based on startTime
  const currentTargetTime = useMemo(() => {
    if (!startTime || startTime === 0n) return preset.targetTime;
    return new Date(Number(startTime) * 1000).toISOString();
  }, [startTime, preset.targetTime]);

  // Fetch reference candle data when result is submitted (status >= 1)
  useEffect(() => {
    if (status < 1 || !preset.usePreviousCloseAsTarget) return;
    if (!currentTargetTime) return;

    setLoading(true);

    // Compute the expected candle open time from the targetTime
    const closeMs = new Date(currentTargetTime).getTime();
    const unitMs = preset.unit * 60 * 1000;
    // We need 2 candles: current (closing at targetTime) + previous
    const toParam = currentTargetTime.replace('Z', '').replace(/\.\d+$/, '');
    const url = `https://api.upbit.com/v1/candles/minutes/${preset.unit}?market=${encodeURIComponent(preset.market)}&to=${encodeURIComponent(toParam)}&count=2`;

    fetch(url, { headers: { Accept: 'application/json' } })
      .then((res) => res.json())
      .then((data: any[]) => {
        if (data && data.length >= 2) {
          setReferenceData({
            currentClose: data[0].trade_price,
            previousClose: data[1].trade_price,
            candleTime: data[0].candle_date_time_kst,
          });
        } else if (data && data.length === 1) {
          setReferenceData({
            currentClose: data[0].trade_price,
            previousClose: 0,
            candleTime: data[0].candle_date_time_kst,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [status, preset.market, preset.unit, preset.usePreviousCloseAsTarget, currentTargetTime]);

  // Don't show this card for fixed targetPrice (already shown in chart)
  if (!preset.usePreviousCloseAsTarget) return null;

  // For Pending status, show the comparison method info
  if (status === 0) {
    return (
      <div className="glass-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-slate-200">Price Comparison Method</h3>
        </div>
        <div className="p-3 rounded-lg bg-slate-900/50 border border-slate-800/50 text-xs text-slate-400 leading-relaxed">
          <p>
            This oracle compares the close price of the{' '}
            <span className="text-slate-200 font-medium">
              {CANDLE_UNIT_LABELS[preset.unit as CandleUnit] || `${preset.unit}m candle`}
            </span>{' '}
            candle after it closes against the{' '}
            <span className="text-brand font-semibold">previous candle close price</span>{' '}
            to determine the result.
          </p>
        </div>
      </div>
    );
  }

  // For Submitted/Finalized status, show actual reference data
  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-4 h-4 text-amber-400" />
        <h3 className="text-sm font-semibold text-slate-200">
          Reference Price Detail
        </h3>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 p-4 rounded-lg bg-slate-900/50 border border-slate-800/50">
          <span className="w-3 h-3 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-slate-500">Loading candle data...</span>
        </div>
      ) : referenceData ? (
        <div className="space-y-3">
          {/* Price comparison visualization */}
          <div className="grid grid-cols-3 gap-3">
            {/* Previous close (reference) */}
            <div className="p-3 rounded-lg bg-slate-900/50 border border-slate-800/50 text-center">
              <p className="text-[10px] text-slate-500 uppercase tracking-tight mb-1">
                Reference (Prev Close)
              </p>
              <p className="text-sm font-bold text-brand tabular-nums">
                ₩{referenceData.previousClose.toLocaleString('en-US')}
              </p>
            </div>

            {/* Arrow */}
            <div className="flex items-center justify-center">
              {referenceData.currentClose >= referenceData.previousClose ? (
                <div className="flex flex-col items-center gap-1">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  <span className="text-[10px] text-emerald-400 font-bold">
                    +{((referenceData.currentClose - referenceData.previousClose) / referenceData.previousClose * 100).toFixed(2)}%
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <TrendingDown className="w-5 h-5 text-rose-400" />
                  <span className="text-[10px] text-rose-400 font-bold">
                    {((referenceData.currentClose - referenceData.previousClose) / referenceData.previousClose * 100).toFixed(2)}%
                  </span>
                </div>
              )}
            </div>

            {/* Current close */}
            <div className="p-3 rounded-lg bg-slate-900/50 border border-slate-800/50 text-center">
              <p className="text-[10px] text-slate-500 uppercase tracking-tight mb-1">
                Candle Close
              </p>
              <p className={cn(
                'text-sm font-bold tabular-nums',
                referenceData.currentClose >= referenceData.previousClose
                  ? 'text-emerald-400'
                  : 'text-rose-400',
              )}>
                ₩{referenceData.currentClose.toLocaleString('en-US')}
              </p>
            </div>
          </div>

          {/* Result derivation */}
          <div className="p-3 rounded-lg bg-slate-900/40 border border-slate-800/40 flex items-center justify-between">
            <div className="text-[10px] text-slate-500">
              {referenceData.currentClose >= referenceData.previousClose
                ? `₩${referenceData.currentClose.toLocaleString('en-US')} ≥ ₩${referenceData.previousClose.toLocaleString('en-US')}`
                : `₩${referenceData.currentClose.toLocaleString('en-US')} < ₩${referenceData.previousClose.toLocaleString('en-US')}`}
            </div>
            <span
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold',
                referenceData.currentClose >= referenceData.previousClose
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
              )}
            >
              {referenceData.currentClose >= referenceData.previousClose ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {referenceData.currentClose >= referenceData.previousClose ? 'UP' : 'DOWN'}
            </span>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-lg bg-slate-900/50 border border-slate-800/50 text-xs text-slate-500">
          Unable to load reference price data. The candle may not have closed yet.
        </div>
      )}
    </div>
  );
}

/* ─── Subscribe Form ──────────────────────────────────────────── */

function SubscribeForm({ requestId }: { requestId: number }) {
  const [callbackAddr, setCallbackAddr] = useState('');
  const { subscribe, isPending, isConfirming } = useSubscription();

  return (
    <div className="space-y-2 pt-2 border-t border-slate-800/50">
      <label className="text-[10px] text-slate-500 uppercase tracking-tight font-semibold">
        Subscribe with Callback
      </label>
      <input
        type="text"
        value={callbackAddr}
        onChange={(e) => setCallbackAddr(e.target.value)}
        placeholder="Callback contract address (0x...)"
        className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-800/50 text-xs text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-brand/40"
      />
      <button
        onClick={() => {
          if (callbackAddr && callbackAddr.startsWith('0x')) {
            subscribe(requestId, callbackAddr as `0x${string}`);
          }
        }}
        disabled={isPending || isConfirming || !callbackAddr}
        className="w-full px-3 py-2 rounded-lg bg-brand/10 border border-brand/40 text-brand text-xs font-semibold hover:bg-brand/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
      >
        {isPending || isConfirming ? 'Processing...' : 'Subscribe'}
      </button>
    </div>
  );
}

/* ─── Small helpers ───────────────────────────────────────────── */

function InfoRow({
  label,
  value,
  mono = false,
  highlight = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-500">{label}</span>
      <span
        className={cn(
          mono && 'font-mono',
          highlight ? 'text-violet-400 font-semibold' : 'text-slate-300',
        )}
      >
        {value}
      </span>
    </div>
  );
}
