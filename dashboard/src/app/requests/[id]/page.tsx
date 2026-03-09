'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Shield,
  MessageSquare,
  Bell,
  BellOff,
  Info,
  RotateCw,
  History,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LifecycleStepper } from '@/components/ui/LifecycleStepper';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { VoteTallyBar } from '@/components/ui/VoteTallyBar';
import { AgentNetworkPulse } from '@/components/requests/AgentNetworkPulse';
import { UpbitEvidenceChart } from '@/components/requests/UpbitEvidenceChart';
import { SimulatedAgentLogs } from '@/components/requests/SimulatedAgentLogs';
import { useRequestDetail, type HistoricalResult } from '@/hooks/useRequestDetail';
import { useFinalizeRequest } from '@/hooks/useFinalizeRequest';
import { useSubscription } from '@/hooks/useSubscription';
import { formatTimestamp, decodeResultBytes } from '@/lib/format';
import { shortenAddress, shortenHash, cn } from '@/lib/utils';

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
  const isPeriodical = detail.interval > 0n;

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
            {isPeriodical && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-500/10 border border-violet-500/20 text-violet-400">
                <RotateCw className="w-3 h-3" />
                Periodical
              </span>
            )}
          </div>
        </div>

        {/* Subscription Button */}
        {detail.status < 3 && (
          <button
            onClick={() =>
              detail.isSubscribed
                ? unsubscribe(requestId)
                : subscribe(requestId)
            }
            disabled={isSubPending || isSubConfirming}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-150',
              detail.isSubscribed
                ? 'bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-400/30'
                : 'bg-brand/10 border border-brand/40 text-brand hover:bg-brand/20',
            )}
          >
            {isSubPending || isSubConfirming ? (
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Processing...
              </span>
            ) : detail.isSubscribed ? (
              <>
                <BellOff className="w-4 h-4" />
                Unsubscribe
              </>
            ) : (
              <>
                <Bell className="w-4 h-4" />
                Subscribe
              </>
            )}
          </button>
        )}
      </div>

      {/* Lifecycle Stepper */}
      <div className="glass-card p-6">
        <LifecycleStepper
          currentStatus={detail.status}
          interval={detail.interval}
          sequenceNumber={detail.sequenceNumber}
        />
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Query & Result & Network (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <UpbitEvidenceChart queryURI={detail.queryURI} />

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
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                {detail.queryURI}
              </p>
            </div>
          </div>

          {/* Submitted Result (current cycle) */}
          {detail.status >= 1 && (
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-semibold text-slate-200">
                  {isPeriodical && detail.sequenceNumber > 0
                    ? `Current Cycle Result (Cycle #${detail.sequenceNumber + 1})`
                    : 'Submitted Result'}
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
                    {isPeriodical && ' The oracle will then start the next cycle.'}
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

          {/* Historical Results (Periodical Only) */}
          {isPeriodical && detail.sequenceNumber > 0 && (
            <HistoricalResultsSection
              historicalResults={detail.historicalResults}
              sequenceNumber={detail.sequenceNumber}
            />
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
                Subscribed contracts will receive the result via callback
                upon finalization.
              </p>
            </div>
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
            {isPeriodical && (
              <>
                <div className="border-t border-slate-800/50 my-2" />
                <InfoRow
                  label="Type"
                  value="Periodical"
                  highlight
                />
                <InfoRow
                  label="Interval"
                  value={formatInterval(Number(detail.interval))}
                />
                <InfoRow
                  label="Completed Cycles"
                  value={String(detail.sequenceNumber)}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Historical Results Section ─────────────────────────────── */

function HistoricalResultsSection({
  historicalResults,
  sequenceNumber,
}: {
  historicalResults: HistoricalResult[];
  sequenceNumber: number;
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="glass-card overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-800/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-slate-200">
            Previous Cycle Results
          </h3>
          <span className="text-[10px] font-mono text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded">
            {sequenceNumber}
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {/* Results list */}
      {isExpanded && (
        <div className="border-t border-slate-800/50">
          <div className="divide-y divide-slate-800/30">
            {[...historicalResults].reverse().map((hr) => (
              <HistoricalResultRow key={hr.sequenceNumber} result={hr} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HistoricalResultRow({ result }: { result: HistoricalResult }) {
  const decoded = decodeResultBytes(result.result);
  const isUp = decoded === 'UP' || decoded === 'YES';

  return (
    <div className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-800/20 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        {/* Cycle number */}
        <span className="text-[11px] font-mono text-slate-500 bg-slate-800/50 px-2 py-0.5 rounded shrink-0">
          #{result.sequenceNumber + 1}
        </span>

        {/* Result badge */}
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold shrink-0',
            isUp
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
          )}
        >
          {decoded || '—'}
        </span>

        {/* Result hash */}
        <span className="text-[10px] font-mono text-slate-600 truncate hidden sm:inline">
          {shortenHash(result.resultHash, 8)}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {/* Submitter */}
        <span className="text-[10px] text-slate-500">
          Agent #{result.submitterAgentId}
        </span>

        {/* Participants count */}
        <span className="text-[10px] text-slate-600 bg-slate-800/40 px-1.5 py-0.5 rounded">
          {result.participantAgentIds.length} participants
        </span>

        {/* Finalized time */}
        <span className="text-[10px] text-slate-600">
          {formatTimestamp(result.disputeDeadline)}
        </span>
      </div>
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

function formatInterval(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0) parts.push(`${s}s`);
  return parts.join(' ');
}
