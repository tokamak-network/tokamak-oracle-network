'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { Swords, Plus, Flame, Zap, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BattleHeroBannerProps {
  totalGames: number;
  activeGames: number;
  totalPrizePool?: number; // in TOKAMAK
}

export function BattleHeroBanner({ totalGames, activeGames, totalPrizePool = 0 }: BattleHeroBannerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Generate deterministic floating particles
  const particles = useMemo(() => {
    return Array.from({ length: 20 }, (_, i) => ({
      id: i,
      left: `${(i * 37 + 13) % 100}%`,
      delay: `${(i * 0.7) % 4}s`,
      duration: `${3 + (i % 4)}s`,
      size: 2 + (i % 3),
      opacity: 0.15 + (i % 5) * 0.05,
    }));
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-700/30">
      {/* Background layers */}
      <div className="absolute inset-0 battle-bg-gradient" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#07070d]/80" />

      {/* Animated grid lines */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(139, 92, 246, 0.5) 1px, transparent 1px),
            linear-gradient(90deg, rgba(139, 92, 246, 0.5) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
        }}
      />

      {/* Floating particles */}
      {mounted && particles.map(p => (
        <div
          key={p.id}
          className="absolute rounded-full bg-brand-light"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            opacity: p.opacity,
            animation: `coin-float ${p.duration} ease-in-out ${p.delay} infinite`,
            bottom: '-10px',
          }}
        />
      ))}

      {/* Content */}
      <div className="relative z-10 px-6 py-8 md:px-10 md:py-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Left: Title & Description */}
          <div className={cn(
            'flex-1 text-center md:text-left',
            mounted && 'slide-in-left'
          )}>
            <div className="flex items-center justify-center md:justify-start gap-3 mb-3">
              <div className="relative p-3 rounded-xl bg-brand/10 border border-brand/30 battle-glow">
                <Swords className="w-8 h-8 text-brand-light" />
                {activeGames > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-[#07070d] pulse-dot" />
                )}
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-black tracking-tight">
                  <span className="bg-gradient-to-r from-brand-light via-purple-300 to-brand-cyan bg-clip-text text-transparent">
                    Oracle Battle
                  </span>
                </h1>
                <p className="text-slate-400 text-sm mt-0.5">
                  On-chain arena where predictions compete
                </p>
              </div>
            </div>

            {/* Stats Row */}
            <div className="flex items-center justify-center md:justify-start gap-4 mt-4">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/30">
                <Flame className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-medium text-slate-300">
                  <span className="text-amber-400 font-bold">{activeGames}</span> Active
                </span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/30">
                <Zap className="w-4 h-4 text-brand-light" />
                <span className="text-sm font-medium text-slate-300">
                  <span className="text-brand-light font-bold">{totalGames}</span> Total Games
                </span>
              </div>
              {totalPrizePool > 0 && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/30">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm font-medium text-slate-300">
                    <span className="text-emerald-400 font-bold">{totalPrizePool.toLocaleString()}</span> TOKAMAK
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: CTA */}
          <div className={cn(
            'flex flex-col items-center gap-3',
            mounted && 'slide-in-right'
          )}>
            <Link
              href="/battle/create"
              className="group relative flex items-center gap-2.5 px-6 py-3.5 rounded-xl font-bold text-white bg-gradient-brand overflow-hidden transition-all duration-300 hover:scale-105 hover:shadow-lg hover:shadow-brand/30"
            >
              {/* Shimmer overlay */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" 
                style={{ backgroundSize: '200% 100%' }} 
              />
              <Plus className="w-5 h-5 relative z-10 transition-transform group-hover:rotate-90 duration-300" />
              <span className="relative z-10">Create New Battle</span>
            </Link>
            <p className="text-xs text-slate-500 text-center">
              Free to create · 10 TOKAMAK on oracle execution
            </p>
          </div>
        </div>
      </div>

      {/* Bottom border glow line */}
      <div className="absolute bottom-0 left-0 right-0 h-[2px] battle-border-flow" />
    </div>
  );
}
