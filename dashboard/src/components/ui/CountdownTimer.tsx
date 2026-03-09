'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { remainingTime } from '@/lib/format';
import { cn } from '@/lib/utils';

interface CountdownTimerProps {
  deadline: bigint | number | undefined;
  label?: string;
  compact?: boolean;
}

export function CountdownTimer({ deadline, label, compact = false }: CountdownTimerProps) {
  const [time, setTime] = useState(remainingTime(deadline));

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(remainingTime(deadline));
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  if (time.expired) {
    return (
      <span className={cn('text-slate-500', compact ? 'text-xs' : 'text-sm')}>
        Expired
      </span>
    );
  }

  const isUrgent = time.total < 300; // less than 5 minutes

  return (
    <div className={cn('flex items-center gap-1.5', compact ? 'text-xs' : 'text-sm')}>
      <Clock className={cn('w-3.5 h-3.5', isUrgent ? 'text-rose-400' : 'text-slate-400')} />
      {label && <span className="text-slate-500">{label}</span>}
      <span
        className={cn(
          'font-mono tabular-nums font-medium',
          isUrgent ? 'text-rose-400' : 'text-slate-300',
        )}
      >
        {time.hours > 0 && `${String(time.hours).padStart(2, '0')}:`}
        {String(time.minutes).padStart(2, '0')}:{String(time.seconds).padStart(2, '0')}
      </span>
    </div>
  );
}
