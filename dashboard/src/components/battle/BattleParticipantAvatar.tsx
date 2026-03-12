'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';

interface BattleParticipantAvatarProps {
  address: string;
  size?: 'sm' | 'md' | 'lg';
  prediction?: boolean;
  showBorder?: boolean;
  className?: string;
}

// Generate deterministic color palette from address
function addressToColors(address: string): { bg: string; fg: string; accent: string } {
  const hash = address.toLowerCase().slice(2, 10);
  const num = parseInt(hash, 16);

  const palettes = [
    { bg: '#7c3aed', fg: '#c4b5fd', accent: '#a78bfa' }, // purple
    { bg: '#06b6d4', fg: '#a5f3fc', accent: '#67e8f9' }, // cyan
    { bg: '#f59e0b', fg: '#fef3c7', accent: '#fbbf24' }, // amber
    { bg: '#10b981', fg: '#a7f3d0', accent: '#34d399' }, // emerald
    { bg: '#ef4444', fg: '#fca5a5', accent: '#f87171' }, // red
    { bg: '#8b5cf6', fg: '#ddd6fe', accent: '#a78bfa' }, // violet
    { bg: '#ec4899', fg: '#fbcfe8', accent: '#f472b6' }, // pink
    { bg: '#3b82f6', fg: '#bfdbfe', accent: '#60a5fa' }, // blue
    { bg: '#14b8a6', fg: '#99f6e4', accent: '#5eead4' }, // teal
    { bg: '#f97316', fg: '#fed7aa', accent: '#fb923c' }, // orange
  ];

  return palettes[num % palettes.length];
}

// Generate simple geometric avatar pattern from address
function generatePattern(address: string): boolean[][] {
  const hash = address.toLowerCase().slice(2, 18);
  const size = 3;
  const grid: boolean[][] = [];

  for (let y = 0; y < size; y++) {
    grid[y] = [];
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 2;
      const val = parseInt(hash.slice(idx % hash.length, idx % hash.length + 2) || 'ff', 16);
      grid[y][x] = val > 100;
    }
  }

  return grid;
}

export function BattleParticipantAvatar({
  address,
  size = 'md',
  prediction,
  showBorder = true,
  className,
}: BattleParticipantAvatarProps) {
  const colors = useMemo(() => addressToColors(address), [address]);
  const pattern = useMemo(() => generatePattern(address), [address]);

  const sizeMap = { sm: 28, md: 36, lg: 48 };
  const px = sizeMap[size];
  const cellSize = Math.floor(px / 5);

  const borderColor = prediction === undefined
    ? 'border-slate-600/50'
    : prediction
      ? 'border-emerald-500/60'
      : 'border-rose-500/60';

  return (
    <div
      className={cn(
        'relative rounded-full overflow-hidden flex-shrink-0',
        showBorder && `border-2 ${borderColor}`,
        className
      )}
      style={{ width: px, height: px }}
    >
      {/* Background */}
      <div
        className="absolute inset-0"
        style={{ backgroundColor: colors.bg + '30' }}
      />

      {/* Pattern grid (mirrored for symmetry) */}
      <svg
        viewBox={`0 0 ${px} ${px}`}
        width={px}
        height={px}
        className="relative z-10"
      >
        {pattern.map((row, y) =>
          row.map((cell, x) => {
            if (!cell) return null;
            // Mirror horizontally for symmetry
            const offsetX = (px - cellSize * 5) / 2;
            const offsetY = (px - cellSize * 3) / 2;
            return (
              <g key={`${x}-${y}`}>
                <rect
                  x={offsetX + x * cellSize}
                  y={offsetY + y * cellSize}
                  width={cellSize}
                  height={cellSize}
                  fill={colors.fg}
                  rx={1}
                />
                {/* Mirror */}
                <rect
                  x={offsetX + (4 - x) * cellSize}
                  y={offsetY + y * cellSize}
                  width={cellSize}
                  height={cellSize}
                  fill={colors.fg}
                  rx={1}
                />
                {/* Center column */}
                <rect
                  x={offsetX + 2 * cellSize}
                  y={offsetY + y * cellSize}
                  width={cellSize}
                  height={cellSize}
                  fill={colors.accent}
                  rx={1}
                />
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}

/** Stack of avatars with overlap */
interface AvatarStackProps {
  addresses: string[];
  predictions?: boolean[];
  maxShow?: number;
  size?: 'sm' | 'md';
}

export function BattleAvatarStack({
  addresses,
  predictions,
  maxShow = 5,
  size = 'sm',
}: AvatarStackProps) {
  const shown = addresses.slice(0, maxShow);
  const remaining = addresses.length - maxShow;
  const overlap = size === 'sm' ? -8 : -10;

  return (
    <div className="flex items-center">
      {shown.map((addr, i) => (
        <div
          key={addr}
          className="relative battle-tooltip"
          style={{ marginLeft: i === 0 ? 0 : overlap, zIndex: shown.length - i }}
          data-tooltip={`${addr.slice(0, 6)}...${addr.slice(-4)}`}
        >
          <BattleParticipantAvatar
            address={addr}
            size={size}
            prediction={predictions?.[i]}
            showBorder
          />
        </div>
      ))}
      {remaining > 0 && (
        <div
          className={cn(
            'flex items-center justify-center rounded-full bg-slate-800 border-2 border-slate-600/50 text-[10px] font-bold text-slate-400',
            size === 'sm' ? 'w-7 h-7' : 'w-9 h-9'
          )}
          style={{ marginLeft: overlap, zIndex: 0 }}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
}
