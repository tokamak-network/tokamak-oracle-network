'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Users,
  Coins,
  MessageSquare,
  Shield,
  Layers,
  Sparkles,
  Swords,
  Zap,
  Timer,
} from 'lucide-react';
import { parseEther } from 'viem';
import { useAccount } from 'wagmi';
import { useBattleSeries, type CreateSeriesParams } from '@/hooks/useBattleSeries';
import { SeriesFormat } from '@/lib/battleStorage';
import { cn } from '@/lib/utils';

const FORMAT_OPTIONS: { key: SeriesFormat; label: string; desc: string; rounds: number }[] = [
  { key: 'BEST_OF_3', label: 'Best of 3', desc: 'First to 2 · Quick match', rounds: 3 },
  { key: 'BEST_OF_5', label: 'Best of 5', desc: 'First to 3 · Balanced match', rounds: 5 },
  { key: 'BEST_OF_7', label: 'Best of 7', desc: 'First to 4 · Comeback chance', rounds: 7 },
];

const INTERVAL_OPTIONS = [
  { value: 300, label: '5m' },
  { value: 600, label: '10m' },
  { value: 1800, label: '30m' },
  { value: 3600, label: '1h' },
  { value: 7200, label: '2h' },
  { value: 86400, label: '24h' },
];

export default function CreateSeriesPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { createSeries, loading } = useBattleSeries();

  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [responseFormat, setResponseFormat] = useState<0 | 1>(1);
  const [executeAt, setExecuteAt] = useState('');
  const [betAmount, setBetAmount] = useState('100');
  const [maxParticipants, setMaxParticipants] = useState('');
  const [disputeWindow, setDisputeWindow] = useState('3600');
  const [format, setFormat] = useState<SeriesFormat>('BEST_OF_3');
  const [roundInterval, setRoundInterval] = useState(600);

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Default execute time
  useEffect(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + 15);
    setExecuteAt(d.toISOString().slice(0, 16));
  }, []);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Please enter a series title';
    if (!prompt.trim()) e.prompt = 'Please enter a prompt';
    if (!executeAt) e.executeAt = 'Please select an execution time';
    else if (new Date(executeAt) <= new Date()) e.executeAt = 'Please select a future time';
    if (!betAmount || parseFloat(betAmount) <= 0) e.betAmount = 'Please enter a bet amount';
    if (maxParticipants && parseInt(maxParticipants) < 2) e.maxParticipants = 'Min 2';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected || !validate()) return;

    const seriesId = createSeries({
      title: title.trim(),
      prompt: prompt.trim(),
      responseFormat,
      betAmount: parseEther(betAmount),
      format,
      roundInterval,
      firstRoundExecuteAt: BigInt(Math.floor(new Date(executeAt).getTime() / 1000)),
      disputeWindow: BigInt(parseInt(disputeWindow)),
      maxParticipants: maxParticipants ? parseInt(maxParticipants) : undefined,
    });

    if (seriesId) {
      router.push(`/battle/series/${seriesId}`);
    }
  };

  const selectedFormat = FORMAT_OPTIONS.find(f => f.key === format)!;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/30">
        <div className="absolute inset-0 battle-bg-gradient" />
        <div className="relative z-10 p-6 flex items-center gap-4">
          <Link
            href="/battle"
            className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/30 hover:bg-slate-800/60 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-slate-400" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-slate-100 flex items-center gap-2">
              <Layers className="w-6 h-6 text-purple-400" />
              Create Series Battle
            </h1>
            <p className="text-slate-400 text-sm mt-0.5">
              Create a series of multiple rounds bundled together
            </p>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-purple-500 via-brand to-purple-500" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Title & Prompt */}
        <div className="glass-card p-6 rounded-xl space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
              <MessageSquare className="w-5 h-5 text-purple-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-200">Series Info</h3>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Series Title</label>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. BTC 5m candle win streak"
              className={cn(
                'w-full px-4 py-3 rounded-xl bg-slate-900/50 border text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all',
                errors.title ? 'border-rose-500/50' : 'border-slate-700/50',
              )}
            />
            {errors.title && <p className="text-rose-400 text-sm mt-1">{errors.title}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Per-round Prompt</label>
            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="e.g. Will Bitcoin price go up in the next 5m candle?"
              className={cn(
                'w-full px-4 py-3 rounded-xl bg-slate-900/50 border text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/40 resize-none transition-all',
                errors.prompt ? 'border-rose-500/50' : 'border-slate-700/50',
              )}
              rows={3}
            />
            {errors.prompt && <p className="text-rose-400 text-sm mt-1">{errors.prompt}</p>}
          </div>

          {/* Response Format */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">Response Format</label>
            <div className="flex gap-3">
              {[
                { value: 0 as const, label: 'YES / NO', desc: 'Yes/No' },
                { value: 1 as const, label: 'UP / DOWN', desc: 'Up/Down' },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setResponseFormat(opt.value)}
                  className={cn(
                    'flex-1 relative p-4 rounded-xl border-2 text-left transition-all duration-300 overflow-hidden',
                    responseFormat === opt.value
                      ? 'bg-brand/10 border-brand/50 battle-glow'
                      : 'bg-slate-900/30 border-slate-700/50 text-slate-400 hover:bg-slate-800/50',
                  )}
                >
                  {responseFormat === opt.value && (
                    <div className="absolute top-2 right-2">
                      <Zap className="w-4 h-4 text-brand animate-vs-pulse" />
                    </div>
                  )}
                  <div className={cn('font-bold text-lg', responseFormat === opt.value ? 'text-brand' : '')}>{opt.label}</div>
                  <div className="text-xs opacity-75 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Series Format */}
        <div className="glass-card p-6 rounded-xl space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
              <Layers className="w-5 h-5 text-purple-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-200">Series Format</h3>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {FORMAT_OPTIONS.map(opt => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFormat(opt.key)}
                className={cn(
                  'p-4 rounded-xl border-2 text-center transition-all duration-300',
                  format === opt.key
                    ? 'bg-purple-500/10 border-purple-500/50 scale-[1.02]'
                    : 'bg-slate-900/30 border-slate-700/50 hover:bg-slate-800/50',
                )}
              >
                <div className={cn(
                  'text-2xl font-black mb-1',
                  format === opt.key ? 'text-purple-400' : 'text-slate-400',
                )}>
                  {opt.rounds}R
                </div>
                <div className={cn(
                  'text-sm font-bold',
                  format === opt.key ? 'text-purple-300' : 'text-slate-400',
                )}>
                  {opt.label}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
              </button>
            ))}
          </div>

          {/* Round Interval */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1">
              <Timer className="w-4 h-4 text-slate-400" />
              Round Interval
            </label>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {INTERVAL_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRoundInterval(opt.value)}
                  className={cn(
                    'px-3 py-2 rounded-lg text-xs font-bold border transition-all',
                    roundInterval === opt.value
                      ? 'bg-brand/10 text-brand border-brand/40'
                      : 'bg-slate-900/30 text-slate-400 border-slate-700/40 hover:bg-slate-800/50',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Game Settings */}
        <div className="glass-card p-6 rounded-xl space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-brand/10 border border-brand/20">
              <Shield className="w-5 h-5 text-brand" />
            </div>
            <h3 className="text-lg font-bold text-slate-200">Game Settings</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1">
                <Calendar className="w-4 h-4 text-slate-400" />
                First Round Execution Time
              </label>
              <input
                type="datetime-local"
                value={executeAt}
                onChange={e => setExecuteAt(e.target.value)}
                className={cn(
                  'w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all',
                  errors.executeAt ? 'border-rose-500/50' : 'border-slate-700/50',
                )}
              />
              {errors.executeAt && <p className="text-rose-400 text-sm mt-1">{errors.executeAt}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1">
                <Coins className="w-4 h-4 text-amber-400" />
                Bet per Round (TOKAMAK)
              </label>
              <input
                type="number"
                min="0.1"
                max="10000"
                step="0.1"
                value={betAmount}
                onChange={e => setBetAmount(e.target.value)}
                className={cn(
                  'w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all',
                  errors.betAmount ? 'border-rose-500/50' : 'border-slate-700/50',
                )}
              />
              {errors.betAmount && <p className="text-rose-400 text-sm mt-1">{errors.betAmount}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1">
                <Users className="w-4 h-4 text-blue-400" />
                Max Participants (optional)
              </label>
              <input
                type="number"
                min="2"
                max="100"
                value={maxParticipants}
                onChange={e => setMaxParticipants(e.target.value)}
                placeholder="No limit"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border border-slate-700/50 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Dispute Window</label>
              <select
                value={disputeWindow}
                onChange={e => setDisputeWindow(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border border-slate-700/50 text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all"
              >
                <option value="3600">1 hour</option>
                <option value="7200">2 hours</option>
                <option value="21600">6 hours</option>
              </select>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="glass-card p-4 bg-slate-900/20 border-slate-700/30 rounded-xl">
          <div className="text-xs text-slate-500 space-y-1.5">
            <p>💡 <strong className="text-slate-400">Series Rules:</strong></p>
            <p>• <strong className="text-purple-400">{selectedFormat.label}</strong> — {selectedFormat.desc}</p>
            <p>• Each round is conducted as an independent oracle battle.</p>
            <p>• Round Interval: <strong className="text-slate-400">{INTERVAL_OPTIONS.find(o => o.value === roundInterval)?.label}</strong></p>
            <p>• Total max prize: <strong className="text-emerald-400">{(parseFloat(betAmount || '0') * selectedFormat.rounds).toFixed(1)} TOKAMAK × number of participants</strong></p>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !isConnected}
          className="group relative w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-purple-600 to-brand overflow-hidden transition-all hover:shadow-lg hover:shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
          <span className="relative z-10 flex items-center justify-center gap-2">
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Creating series...
              </>
            ) : (
              <>
                <Layers className="w-5 h-5" />
                Create Series
                <Sparkles className="w-4 h-4 animate-vs-pulse" />
              </>
            )}
          </span>
        </button>

        {!isConnected && (
          <p className="text-center text-sm text-slate-500">Please connect your wallet</p>
        )}
      </form>
    </div>
  );
}
