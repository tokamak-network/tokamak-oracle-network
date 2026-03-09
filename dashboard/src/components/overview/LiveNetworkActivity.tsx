'use client';

import { useEffect, useState } from 'react';
import { Activity, Radio, Cpu, CheckCircle2, MessageSquare, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ActivityEvent {
  id: string;
  type: 'request' | 'judgment' | 'consensus' | 'dispute' | 'heartbeat';
  message: string;
  timestamp: Date;
  agentId?: number;
}

const EVENT_TYPES = {
  request: { icon: MessageSquare, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  judgment: { icon: Cpu, color: 'text-brand-light', bg: 'bg-brand/10' },
  consensus: { icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  dispute: { icon: ShieldAlert, color: 'text-rose-400', bg: 'bg-rose-500/10' },
  heartbeat: { icon: Radio, color: 'text-slate-500', bg: 'bg-slate-500/5' },
};

export function LiveNetworkActivity() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);

  // Simulated live events for demo
  useEffect(() => {
    const initialEvents: ActivityEvent[] = [
      { id: '1', type: 'heartbeat', message: 'Agent #0 heartbeat broadcasted', timestamp: new Date(Date.now() - 5000) },
      { id: '2', type: 'heartbeat', message: 'Agent #1 heartbeat broadcasted', timestamp: new Date(Date.now() - 4000) },
      { id: '3', type: 'heartbeat', message: 'Agent #2 heartbeat broadcasted', timestamp: new Date(Date.now() - 3000) },
    ];
    setEvents(initialEvents);

    const interval = setInterval(() => {
      const types: (keyof typeof EVENT_TYPES)[] = ['request', 'judgment', 'consensus', 'heartbeat'];
      const randomType = types[Math.floor(Math.random() * types.length)];
      const randomAgent = Math.floor(Math.random() * 5);
      
      let message = '';
      switch(randomType) {
        case 'request': message = `New Oracle Request detected from user 0x${Math.random().toString(16).slice(2, 6)}...`; break;
        case 'judgment': message = `Agent #${randomAgent} broadcasted judgment for request #${100 + Math.floor(Math.random() * 10)}`; break;
        case 'consensus': message = `Quorum reached for request #${100 + Math.floor(Math.random() * 10)}`; break;
        case 'heartbeat': message = `Agent #${randomAgent} heartbeat broadcasted`; break;
      }

      const newEvent: ActivityEvent = {
        id: Math.random().toString(),
        type: randomType,
        message,
        timestamp: new Date(),
        agentId: randomAgent,
      };

      setEvents(prev => [newEvent, ...prev].slice(0, 10));
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="glass-card flex flex-col h-[400px]">
      <div className="px-5 py-4 border-b border-slate-800/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-brand animate-pulse" />
          <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">Live Network Activity</h3>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          LIVE
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {events.map((event) => {
          const Config = EVENT_TYPES[event.type];
          return (
            <div 
              key={event.id}
              className="flex items-start gap-3 p-3 rounded-lg hover:bg-slate-800/40 transition-colors group animate-in slide-in-from-top-2 duration-500"
            >
              <div className={cn("mt-0.5 p-1.5 rounded-md shrink-0", Config.bg)}>
                <Config.icon className={cn("w-3.5 h-3.5", Config.color)} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-300 leading-snug truncate group-hover:text-slate-100 transition-colors">
                  {event.message}
                </p>
                <p className="text-[10px] text-slate-500 mt-1 font-mono">
                  {event.timestamp.toLocaleTimeString()}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      
      <div className="p-3 border-t border-slate-800/50 bg-slate-900/30">
        <button className="w-full py-1.5 text-[10px] font-bold text-slate-500 hover:text-brand uppercase tracking-widest transition-colors">
          View All Network Events
        </button>
      </div>
    </div>
  );
}
