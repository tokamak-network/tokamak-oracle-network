'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FileText, Filter, ExternalLink, BarChart3, MessageSquare, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { useRequestCount, useRequestList } from '@/hooks/useRequests';
import { formatTimestamp, timeAgo, summarizeQuery, decodeResultBytes } from '@/lib/format';
import { shortenAddress } from '@/lib/utils';
import { cn } from '@/lib/utils';

const statusFilters = [
  { label: 'All', value: -1 },
  { label: 'Pending', value: 0 },
  { label: 'Submitted', value: 1 },
  { label: 'Disputed', value: 2 },
  { label: 'Finalized', value: 3 },
  { label: 'Failed', value: 4 },
];

export default function RequestsPage() {
  const [filter, setFilter] = useState(-1);
  const { data: reqCount } = useRequestCount();
  const count = Number(reqCount || 0);
  const { requests, isLoading } = useRequestList(count);

  const filtered = filter === -1 ? requests : requests.filter((r) => r.status === filter);
  const sorted = [...filtered].reverse(); // newest first

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Oracle Requests</h1>
          <p className="page-subtitle">{count} total requests</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <Filter className="w-3.5 h-3.5 text-slate-500" />
        {statusFilters.map((sf) => (
          <button
            key={sf.value}
            onClick={() => setFilter(sf.value)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200',
              filter === sf.value
                ? 'bg-brand/15 text-brand-light border border-brand/20'
                : 'text-slate-400 hover:text-slate-300 hover:bg-slate-800/50 border border-transparent',
            )}
          >
            {sf.label}
            {sf.value === -1 && ` (${count})`}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700/30">
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">ID</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Query</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Requester</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Quorum</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Result</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Deadline</th>
              <th className="px-5 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Created</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td colSpan={10} className="px-5 py-4">
                    <div className="w-full h-4 rounded bg-slate-800/60" />
                  </td>
                </tr>
              ))
            ) : sorted.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-5 py-12 text-center">
                  <FileText className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">No requests found</p>
                </td>
              </tr>
            ) : (
              sorted.map((req) => {
                return (
                  <tr
                    key={req.requestId}
                    className="hover:bg-slate-800/20 transition-colors group"
                  >
                    <td className="px-5 py-3.5">
                      <span className="text-xs font-mono text-brand font-semibold tabular-nums">
                        #{req.requestId}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 max-w-[260px]">
                      {(() => {
                        const summary = summarizeQuery(req.queryURI);
                        return (
                          <div className="flex items-center gap-2 min-w-0">
                            {summary.type === 'upbit-candle' ? (
                              <BarChart3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : (
                              <MessageSquare className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <p className="text-sm text-slate-300 truncate">
                              {summary.label}
                            </p>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-xs font-mono text-slate-400">
                        {shortenAddress(req.requester)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-xs text-slate-300 font-medium tabular-nums">
                        {req.quorumRequired}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={req.status} pulse={req.status < 3} />
                    </td>
                    <td className="px-5 py-3.5 max-w-[200px]">
                      {req.status >= 1 && req.result ? (
                        (() => {
                          const decoded = decodeResultBytes(req.result);
                          if (!decoded) return <span className="text-xs text-slate-600">—</span>;
                          return (
                            <div className="flex items-start gap-1.5 min-w-0">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />
                              <p className="text-xs text-emerald-300/90 truncate font-medium" title={decoded}>
                                {decoded.length > 40 ? decoded.slice(0, 40) + '…' : decoded}
                              </p>
                            </div>
                          );
                        })()
                      ) : (
                        <span className="text-xs text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {req.status === 0 ? (
                        <div className="space-y-1">
                          {Number(req.startTime) > Date.now() / 1000 ? (
                            <div className="flex flex-col">
                              <span className="text-[10px] text-slate-500 uppercase tracking-tight">Starts in</span>
                              <CountdownTimer deadline={req.startTime} compact />
                            </div>
                          ) : (
                            <div className="flex flex-col">
                              <span className="text-[10px] text-slate-500 uppercase tracking-tight">Ends in</span>
                              <CountdownTimer deadline={req.deadline} compact />
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">{timeAgo(req.deadline)}</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-xs text-slate-500">{timeAgo(req.createdAt)}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/requests/${req.requestId}`}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-slate-500 hover:text-brand" />
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
