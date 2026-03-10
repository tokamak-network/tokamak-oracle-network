'use client';

import { cn } from '@/lib/utils';
import { Check, Clock, AlertTriangle, XCircle } from 'lucide-react';

const steps = [
  { status: 0, label: 'Created', icon: Clock },
  { status: 1, label: 'Submitted', icon: Check },
  { status: 2, label: 'Disputed', icon: AlertTriangle },
  { status: 3, label: 'Finalized', icon: Check },
];

interface LifecycleStepperProps {
  currentStatus: number;
}

export function LifecycleStepper({
  currentStatus,
}: LifecycleStepperProps) {
  const isFailed = currentStatus === 4;

  return (
    <div className="space-y-4">
      {/* Stepper */}
      <div className="flex items-center w-full">
        {steps.map((step, index) => {
          const isCompleted = step.status < currentStatus;
          const isCurrent = step.status === currentStatus;

          const Icon =
            isFailed && isCurrent
              ? XCircle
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
                      : isCompleted
                          ? 'text-emerald-400'
                          : isCurrent
                            ? 'text-brand-light'
                            : 'text-slate-600',
                  )}
                >
                  {isFailed && isCurrent
                    ? 'Failed'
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
      </div>
    </div>
  );
}
