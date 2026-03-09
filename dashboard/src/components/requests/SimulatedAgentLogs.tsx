'use client';

import { useEffect, useState, useRef } from 'react';
import { Terminal, CheckCircle2, Loader2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'process' | 'error';
  agentId?: number;
}

interface SimulatedAgentLogsProps {
  requestId: number;
  status: number;
  participants: number[];
}

export function SimulatedAgentLogs({ requestId, status, participants }: SimulatedAgentLogsProps) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Generate initial logs based on status
    const newLogs: LogEntry[] = [
      {
        id: '1',
        timestamp: new Date().toLocaleTimeString(),
        message: `Oracle Request #${requestId} detected on-chain.`,
        type: 'info',
      },
    ];

    if (status >= 1) {
      newLogs.push({
        id: '2',
        timestamp: new Date().toLocaleTimeString(),
        message: `Agent #0 started reasoning process...`,
        type: 'process',
      });
      newLogs.push({
        id: '3',
        timestamp: new Date().toLocaleTimeString(),
        message: `Fetched external data source (Upbit API).`,
        type: 'success',
      });
      newLogs.push({
        id: '4',
        timestamp: new Date().toLocaleTimeString(),
        message: `Judgment normalized to response format.`,
        type: 'success',
      });
      newLogs.push({
        id: '5',
        timestamp: new Date().toLocaleTimeString(),
        message: `Broadcasting signed judgment to P2P network...`,
        type: 'info',
      });
    }

    if (participants.length > 0) {
      participants.forEach((pid, idx) => {
        newLogs.push({
          id: `p-${pid}-${idx}`,
          timestamp: new Date().toLocaleTimeString(),
          message: `Received matching judgment from Agent #${pid} via GossipSub.`,
          type: 'success',
        });
      });
    }

    if (status === 3) {
      newLogs.push({
        id: 'final',
        timestamp: new Date().toLocaleTimeString(),
        message: `Quorum reached. Result finalized on-chain.`,
        type: 'success',
      });
    }

    setLogs(newLogs);
  }, [requestId, status, participants.length]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="glass-card flex flex-col h-[300px] overflow-hidden">
      <div className="px-4 py-2 border-b border-slate-800/50 bg-slate-900/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-bold text-slate-300 uppercase tracking-tight">Agent Network Logs</span>
        </div>
        <div className="flex gap-1">
          <div className="w-2 h-2 rounded-full bg-rose-500/50" />
          <div className="w-2 h-2 rounded-full bg-amber-500/50" />
          <div className="w-2 h-2 rounded-full bg-emerald-500/50" />
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 p-4 overflow-y-auto space-y-2 font-mono text-[11px] bg-black/20"
      >
        {logs.map((log) => (
          <div key={log.id} className="flex gap-3 animate-in fade-in slide-in-from-left-2 duration-300">
            <span className="text-slate-600 shrink-0">{log.timestamp}</span>
            <span className={cn(
              "flex items-center gap-1.5",
              log.type === 'success' ? "text-emerald-400" :
              log.type === 'process' ? "text-brand-light" :
              log.type === 'error' ? "text-rose-400" :
              "text-slate-400"
            )}>
              {log.type === 'process' && <Loader2 className="w-3 h-3 animate-spin" />}
              {log.type === 'success' && <CheckCircle2 className="w-3 h-3" />}
              {log.type === 'info' && <Info className="w-3 h-3" />}
              {log.message}
            </span>
          </div>
        ))}
        {status === 0 && (
          <div className="flex gap-3 animate-pulse">
            <span className="text-slate-600 shrink-0">{new Date().toLocaleTimeString()}</span>
            <span className="text-brand-light flex items-center gap-1.5">
              <Loader2 className="w-3 h-3 animate-spin" />
              Waiting for execution start time...
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
