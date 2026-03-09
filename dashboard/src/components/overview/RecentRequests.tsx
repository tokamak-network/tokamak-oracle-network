'use client';

import Link from 'next/link';
import { ArrowRight, ExternalLink, BarChart3, MessageSquare } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatTimestamp, timeAgo, summarizeQuery } from '@/lib/format';
import { shortenAddress } from '@/lib/utils';
import type { RequestData } from '@/hooks/useRequests';

interface RecentRequestsProps {
  requests: RequestData[];
}

export function RecentRequests({ requests }: RecentRequestsProps) {
  // Requests are already limited and ordered by the hook if we wanted, 
  // but let's keep the reverse for newest first UI.
  const recent = [...requests].reverse();

  return (
    <div className="glass-card">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/30">
        <h3 className="text-sm font-semibold text-slate-200">Recent Requests</h3>
        <Link
          href="/requests"
          className="flex items-center gap-1 text-xs text-brand hover:text-brand-light transition-colors"
        >
          View all <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {recent.length === 0 ? (
        <div className="flex items-center justify-center h-40 text-sm text-slate-600">
          No requests yet
        </div>
      ) : (
        <div className="divide-y divide-slate-800/50">
          {recent.map((req) => (
            <Link
              key={req.requestId}
              href={`/requests/${req.requestId}`}
              className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-800/30 transition-colors group"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span className="text-xs font-mono text-brand tabular-nums font-medium w-8">
                  #{req.requestId}
                </span>
                <div className="min-w-0">
                  {(() => {
                    const summary = summarizeQuery(req.queryURI, 80);
                    return (
                      <div className="flex items-center gap-1.5">
                        {summary.type === 'upbit-candle' ? (
                          <BarChart3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : (
                          <MessageSquare className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <p className="text-sm text-slate-300 truncate max-w-[400px]">
                          {summary.label}
                        </p>
                      </div>
                    );
                  })()}
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    by {shortenAddress(req.requester)} · {timeAgo(req.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={req.status} />
                <ExternalLink className="w-3.5 h-3.5 text-slate-700 group-hover:text-slate-500 transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
