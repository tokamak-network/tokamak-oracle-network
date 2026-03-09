'use client';

import { cn } from '@/lib/utils';
import { Check, Clock, AlertTriangle, XCircle, RotateCw } from 'lucide-react';

const steps = [
  { status: 0, label: 'Created', icon: Clock },
  { status: 1, label: 'Submitted', icon: Check },
  { status: 2, label: 'Disputed', icon: AlertTriangle },
  { status: 3, label: 'Finalized', icon: Check },
];

interface LifecycleStepperProps {
  currentStatus: number;
  /** interval > 0 means this is a periodical (recurring) oracle */
  interval?: bigint;
  /** Number of completed cycles */
  sequenceNumber?: number;
}

export function LifecycleStepper({
  currentStatus,
  interval,
  sequenceNumber = 0,
}: LifecycleStepperProps) {
  const isFailed = currentStatus === 4;
  const isPeriodical = interval !== undefined && interval > 0n;

  // For periodical oracles that have completed cycles and are back to Pending,
  // show the cycling indicator
  const isRecycled = isPeriodical && sequenceNumber > 0 && currentStatus === 0;

  return (
    <div className="space-y-4">
      {/* Periodical indicator */}
      {isPeriodical && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCw className={cn(
              'w-3.5 h-3.5',
              isRecycled ? 'text-brand animate-spin' : 'text-slate-500',
            )} style={isRecycled ? { animationDuration: '3s' } : undefined} />
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Periodical Oracle
            </span>
          </div>
          {sequenceNumber > 0 && (
            <span className="text-[11px] font-mono text-brand bg-brand/10 border border-brand/20 px-2 py-0.5 rounded-full">
              Cycle #{sequenceNumber + 1}
              <span className="text-slate-500 ml-1">
                ({sequenceNumber} completed)
              </span>
            </span>
          )}
        </div>
      )}

      {/* Stepper */}
      <div className="flex items-center w-full">
        {steps.map((step, index) => {
          const isCompleted = step.status < currentStatus;
          const isCurrent = step.status === currentStatus;

          // For recycled periodical: Pending is highlighted as "active/recycled"
          const isRecycledPending = isRecycled && step.status === 0;

          const Icon =
            isFailed && isCurrent
              ? XCircle
              : isRecycledPending
                ? RotateCw
                : step.icon;

          return (
            <div
              key={step.status}
              className="flex items-center flex-1 last:flex-none"
            >
              {/* Step circle */}
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cn(
                    'flex items-center justify-center w-9 h-9 rounded-full border-2 transition-all duration-500',
                    isFailed && isCurrent
                      ? 'border-rose-500 bg-rose-500/20'
                      : isRecycledPending
                        ? 'border-brand bg-brand/20 animate-glow'
                        : isCompleted
                          ? 'border-emerald-500 bg-emerald-500/20'
                          : isCurrent
                            ? 'border-brand bg-brand/20 animate-glow'
                            : 'border-slate-700 bg-slate-800/50',
                  )}
                >
                  <Icon
                    className={cn(
                      'w-4 h-4',
                      isFailed && isCurrent
                        ? 'text-rose-400'
                        : isRecycledPending
                          ? 'text-brand-light'
                          : isCompleted
                            ? 'text-emerald-400'
                            : isCurrent
                              ? 'text-brand-light'
                              : 'text-slate-600',
                    )}
                  />
                </div>
                <span
                  className={cn(
                    'text-[11px] font-medium whitespace-nowrap',
                    isFailed && isCurrent
                      ? 'text-rose-400'
                      : isRecycledPending
                        ? 'text-brand-light'
                        : isCompleted
                          ? 'text-emerald-400'
                          : isCurrent
                            ? 'text-brand-light'
                            : 'text-slate-600',
                  )}
                >
                  {isFailed && isCurrent
                    ? 'Failed'
                    : isRecycledPending
                      ? 'Waiting Next Cycle'
                      : step.label}
                </span>
              </div>

              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="flex-1 mx-2 mt-[-18px]">
                  <div
                    className={cn(
                      'h-0.5 rounded-full transition-all duration-500',
                      isCompleted
                        ? 'bg-emerald-500/50'
                        : 'bg-slate-700/50',
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}

        {/* Recycling arrow: Finalized → back to Created */}
        {isPeriodical && (
          <div className="flex items-center ml-2 mt-[-18px]">
            <div className="flex flex-col items-center gap-1">
              <div className={cn(
                'flex items-center justify-center w-7 h-7 rounded-full border-2 transition-all',
                isRecycled
                  ? 'border-brand/60 bg-brand/10'
                  : 'border-slate-700/40 bg-slate-800/30',
              )}>
                <RotateCw className={cn(
                  'w-3.5 h-3.5',
                  isRecycled ? 'text-brand' : 'text-slate-600',
                )} />
              </div>
              <span className={cn(
                'text-[9px] font-medium whitespace-nowrap',
                isRecycled ? 'text-brand/80' : 'text-slate-600/60',
              )}>
                Repeat
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
