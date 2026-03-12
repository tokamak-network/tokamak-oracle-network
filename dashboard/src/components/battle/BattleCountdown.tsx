'use client';

import { useEffect, useState } from 'react';
import { Clock, AlertTriangle, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BattleCountdownProps {
  executeAt: bigint;
  className?: string;
  variant?: 'compact' | 'full' | 'card';
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total: number;
  expired: boolean;
}

function calcTimeLeft(executeAt: bigint): TimeLeft {
  const now = Math.floor(Date.now() / 1000);
  const target = Number(executeAt);
  const diff = target - now;

  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0, expired: true };
  }

  return {
    days: Math.floor(diff / 86400),
    hours: Math.floor((diff % 86400) / 3600),
    minutes: Math.floor((diff % 3600) / 60),
    seconds: diff % 60,
    total: diff,
    expired: false,
  };
}

export function BattleCountdown({ executeAt, className, variant = 'full' }: BattleCountdownProps) {
  const [time, setTime] = useState<TimeLeft>(calcTimeLeft(executeAt));
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      const newTime = calcTimeLeft(executeAt);
      setTime(newTime);

      // Flash effect each second when urgent
      if (newTime.total <= 60 && newTime.total > 0) {
        setFlash(true);
        setTimeout(() => setFlash(false), 200);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [executeAt]);

  const isUrgent = time.total > 0 && time.total <= 300; // 5 min
  const isCritical = time.total > 0 && time.total <= 60; // 1 min

  if (time.expired) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <Zap className="w-4 h-4 text-amber-400 animate-vs-pulse" />
        <span className="text-sm font-bold text-amber-400">Waiting for Oracle</span>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={cn(
        'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg transition-all',
        isCritical
          ? 'bg-rose-500/10 border border-rose-500/20 urgent-shake'
          : isUrgent
            ? 'bg-amber-500/10 border border-amber-500/20'
            : 'bg-slate-800/50 border border-slate-700/30',
        className
      )}>
        <Clock className={cn(
          'w-3 h-3',
          isCritical ? 'text-rose-400' : isUrgent ? 'text-amber-400' : 'text-slate-400'
        )} />
        <span className={cn(
          'text-xs font-mono font-bold tabular-nums',
          isCritical ? 'text-rose-400' : isUrgent ? 'text-amber-400' : 'text-slate-300',
          flash && 'animate-count-pop'
        )}>
          {time.days > 0 && `${time.days}d `}
          {String(time.hours).padStart(2, '0')}:
          {String(time.minutes).padStart(2, '0')}:
          {String(time.seconds).padStart(2, '0')}
        </span>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className={cn(
        'glass-card p-5 text-center overflow-hidden relative',
        isCritical && 'border-rose-500/30',
        isUrgent && !isCritical && 'border-amber-500/30',
        className
      )}>
        {/* Urgency background pulse */}
        {(isUrgent || isCritical) && (
          <div className={cn(
            'absolute inset-0 animate-pulse',
            isCritical ? 'bg-rose-500/5' : 'bg-amber-500/5'
          )} />
        )}

        <div className="relative z-10">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className={cn(
              'relative p-2 rounded-lg',
              isCritical
                ? 'bg-rose-500/10 border border-rose-500/20'
                : isUrgent
                  ? 'bg-amber-500/10 border border-amber-500/20'
                  : 'bg-slate-800/60 border border-slate-700/30'
            )}>
              {isCritical ? (
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              ) : (
                <Clock className={cn(
                  'w-5 h-5',
                  isUrgent ? 'text-amber-400' : 'text-brand-light'
                )} />
              )}
            </div>
            <span className="text-sm font-medium text-slate-400">
              {isCritical ? 'Starting soon!' : isUrgent ? 'Closing soon' : 'Until execution'}
            </span>
          </div>

          {/* Digital clock display */}
          <div className="flex items-center justify-center gap-2">
            {time.days > 0 && (
              <>
                <TimeBlock value={time.days} label="d" urgent={isUrgent} critical={isCritical} flash={flash} />
                <span className="text-xl font-bold text-slate-600">:</span>
              </>
            )}
            <TimeBlock value={time.hours} label="h" urgent={isUrgent} critical={isCritical} flash={flash} />
            <span className={cn(
              'text-xl font-bold',
              isCritical ? 'text-rose-400' : isUrgent ? 'text-amber-400' : 'text-slate-600',
              'animate-pulse'
            )}>:</span>
            <TimeBlock value={time.minutes} label="m" urgent={isUrgent} critical={isCritical} flash={flash} />
            <span className={cn(
              'text-xl font-bold',
              isCritical ? 'text-rose-400' : isUrgent ? 'text-amber-400' : 'text-slate-600',
              'animate-pulse'
            )}>:</span>
            <TimeBlock value={time.seconds} label="s" urgent={isUrgent} critical={isCritical} flash={flash} />
          </div>
        </div>
      </div>
    );
  }

  // variant === 'full' (default)
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className={cn(
        'relative p-2 rounded-lg',
        isCritical
          ? 'bg-rose-500/10 ring-pulse text-rose-400'
          : isUrgent
            ? 'bg-amber-500/10 text-amber-400'
            : 'bg-slate-800/60 text-slate-400'
      )}>
        <Clock className="w-5 h-5" />
      </div>
      <div>
        <span className="text-xs text-slate-500 block">
          {isCritical ? '⚠️ Closing soon!' : isUrgent ? '⏰ Closing soon' : 'Until execution'}
        </span>
        <span className={cn(
          'text-lg font-mono font-bold tabular-nums',
          isCritical ? 'text-rose-400' : isUrgent ? 'text-amber-400' : 'text-slate-200',
          flash && 'animate-count-pop'
        )}>
          {time.days > 0 && `${time.days}d `}
          {String(time.hours).padStart(2, '0')}:
          {String(time.minutes).padStart(2, '0')}:
          {String(time.seconds).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
}

function TimeBlock({ value, label, urgent, critical, flash }: {
  value: number;
  label: string;
  urgent: boolean;
  critical: boolean;
  flash: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <div className={cn(
        'px-3 py-2 rounded-lg border font-mono text-2xl font-black tabular-nums leading-none transition-all',
        critical
          ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          : urgent
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            : 'bg-slate-800/60 border-slate-700/30 text-slate-200',
        flash && 'scale-105'
      )}>
        {String(value).padStart(2, '0')}
      </div>
      <span className="text-[10px] text-slate-500 mt-1 font-medium">{label}</span>
    </div>
  );
}
