'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Users,
  Coins,
  MessageSquare,
  Shield,
  Share2,
  Copy,
  CheckCircle,
  Swords,
  X as TwitterIcon,
  Sparkles,
  Zap,
} from 'lucide-react';
import { parseEther, Hex } from 'viem';
import { useAccount } from 'wagmi';
import { useOffchainBattle } from '@/hooks/useOffchainBattle';
import { useOffchainBattleGame } from '@/hooks/useOffchainBattle';
import { generateGameURL, formatGameKey } from '@/lib/battleSigning';
import { GameShareCard } from '@/components/battle/GameShareCard';
import { cn } from '@/lib/utils';

export default function CreateBattlePage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { createGame, loading } = useOffchainBattle();

  // Form state
  const [prompt, setPrompt] = useState('');
  const [responseFormat, setResponseFormat] = useState<0 | 1>(0);
  const [executeAt, setExecuteAt] = useState('');
  const [betAmount, setBetAmount] = useState('100');
  const [maxParticipants, setMaxParticipants] = useState('');
  const [disputeWindow, setDisputeWindow] = useState('3600');

  // Creation result
  const [createdGameKey, setCreatedGameKey] = useState<string | null>(null);
  const [gameURL, setGameURL] = useState('');
  const [showAdvancedShare, setShowAdvancedShare] = useState(false);
  const [copied, setCopied] = useState(false);

  // Load created game details
  const { game: createdGame } = useOffchainBattleGame(createdGameKey as Hex | null);

  // Validation
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!prompt.trim()) {
      newErrors.prompt = 'Please enter a prompt';
    } else if (prompt.length > 500) {
      newErrors.prompt = 'Prompt must be 500 characters or less';
    }

    if (!executeAt) {
      newErrors.executeAt = 'Please select an execution time';
    } else {
      const executeTime = new Date(executeAt);
      const now = new Date();
      if (executeTime <= now) {
        newErrors.executeAt = 'Execution time must be in the future';
      } else if (executeTime.getTime() - now.getTime() < 10 * 60 * 1000) {
        newErrors.executeAt = 'Execution time must be at least 10 minutes from now';
      }
    }

    if (!betAmount || parseFloat(betAmount) <= 0) {
      newErrors.betAmount = 'Please enter a bet amount';
    } else if (parseFloat(betAmount) > 10000) {
      newErrors.betAmount = 'Bet amount too large (max 10,000 TOKAMAK)';
    }

    if (maxParticipants && parseInt(maxParticipants) < 2) {
      newErrors.maxParticipants = 'Must be at least 2 participants';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isConnected) {
      alert('Please connect your wallet');
      return;
    }

    if (!validateForm()) {
      return;
    }

    try {
      // Parse datetime-local value explicitly as local time to avoid AM/PM ambiguity
      const [datePart, timePart] = executeAt.split('T');
      const [yr, mo, dy] = datePart.split('-').map(Number);
      const [hr, mn] = timePart.split(':').map(Number);
      const executeDate = new Date(yr, mo - 1, dy, hr, mn, 0);
      const executeTime = BigInt(Math.floor(executeDate.getTime() / 1000));
      const bet = parseEther(betAmount);
      const dispute = BigInt(parseInt(disputeWindow));
      const maxPart = maxParticipants ? parseInt(maxParticipants) : undefined;

      const gameKey = await createGame({
        prompt: prompt.trim(),
        executeAt: executeTime,
        betAmount: bet,
        responseFormat,
        disputeWindow: dispute,
        maxParticipants: maxPart,
      });

      if (gameKey) {
        setCreatedGameKey(gameKey);
        const url = generateGameURL(gameKey);
        setGameURL(url);
      } else {
        alert('Failed to create game');
      }
    } catch (error) {
      console.error('Failed to create game:', error);
      alert('Failed to create game');
    }
  };

  const goToGame = () => {
    if (createdGameKey) {
      router.push(`/battle/${createdGameKey}`);
    }
  };

  // Copy game URL
  const copyGameURL = async () => {
    try {
      await navigator.clipboard.writeText(gameURL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy URL:', error);
    }
  };

  // Share to Twitter
  const shareToTwitter = () => {
    if (!createdGame) return;

    const text = encodeURIComponent(
      `🎯 I created a new Oracle Battle!\n\n"${createdGame.prompt}"\n\n💰 Bet: ${Number(createdGame.betAmount) / 1e18} TOKAMAK\n⏰ Execute: ${new Date(Number(createdGame.executeAt) * 1000).toLocaleDateString()}\n\n${createdGame.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'} Predict and share the prize!\n\n#OracleBattle #Tokamak #DeFi\n\n${gameURL}`
    );
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  // Set default execute time (KST = local time for datetime-local input)
  useEffect(() => {
    const defaultTime = new Date();
    defaultTime.setHours(defaultTime.getHours() + 1);
    // Format as local time string for datetime-local input (YYYY-MM-DDTHH:mm)
    const pad = (n: number) => n.toString().padStart(2, '0');
    const y = defaultTime.getFullYear();
    const m = pad(defaultTime.getMonth() + 1);
    const d = pad(defaultTime.getDate());
    const h = pad(defaultTime.getHours());
    const min = pad(defaultTime.getMinutes());
    setExecuteAt(`${y}-${m}-${d}T${h}:${min}`);
  }, []);

  // ===== SUCCESS STATE =====
  if (createdGameKey) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Success Header */}
        <div className="relative overflow-hidden glass-card p-8 text-center rounded-2xl">
          {/* Background effects */}
          <div className="absolute inset-0 battle-bg-gradient" />
          <div className="absolute bottom-0 left-0 right-0 h-[2px] battle-border-flow" />

          <div className="relative z-10">
            <div className="flex justify-center mb-5">
              <div className="relative p-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 battle-glow-emerald">
                <CheckCircle className="w-10 h-10 text-emerald-400" />
                <Sparkles className="absolute -top-1 -right-1 w-5 h-5 text-amber-400 animate-vs-pulse" />
              </div>
            </div>
            <h1 className="text-3xl font-black text-slate-200 mb-2">
              🎉 Battle Created!
            </h1>
            <p className="text-slate-400 mb-4 text-sm">
              Share the link with participants to start the battle
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800/50 border border-slate-700/50">
              <Swords className="w-4 h-4 text-brand" />
              <span className="text-sm font-bold text-slate-300 font-mono">
                {formatGameKey(createdGameKey as Hex)}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Share */}
        <div className="glass-card p-6 rounded-xl">
          <div className="text-center space-y-4">
            <h3 className="text-lg font-bold text-slate-200">
              Invite your friends!
            </h3>

            <div className="flex flex-col sm:flex-row items-center gap-3 max-w-md mx-auto">
              <button
                onClick={copyGameURL}
                className={cn(
                  'flex-1 w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border font-bold transition-all hover:scale-[1.02]',
                  copied
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-brand/10 text-brand border-brand/40 hover:bg-brand/20'
                )}
              >
                {copied ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                {copied ? 'Invite link copied!' : 'Copy Invite Link'}
              </button>

              <button
                onClick={shareToTwitter}
                className="flex-1 w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/30 font-bold transition-all hover:scale-[1.02]"
              >
                <TwitterIcon className="w-5 h-5" />
                Share on Twitter
              </button>
            </div>
          </div>
        </div>

        {/* Advanced Share */}
        {createdGame && (
          <div className="space-y-3">
            <button
              onClick={() => setShowAdvancedShare(!showAdvancedShare)}
              className="w-full text-center text-sm text-slate-500 hover:text-slate-400 underline transition-colors"
            >
              {showAdvancedShare ? 'Hide advanced share options' : 'View QR code & advanced share options'}
            </button>

            {showAdvancedShare && (
              <GameShareCard
                game={createdGame}
                gameURL={gameURL}
                className="animate-in slide-in-from-top-5 duration-200"
              />
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={goToGame}
            className="group relative flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-white bg-gradient-brand overflow-hidden transition-all hover:shadow-lg hover:shadow-brand/20"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
            <Swords className="w-5 h-5 relative z-10" />
            <span className="relative z-10">Go to Battle Arena</span>
          </button>
          <Link
            href="/battle"
            className="btn-secondary flex items-center justify-center gap-2 px-6 py-3.5"
          >
            List
          </Link>
        </div>
      </div>
    );
  }

  // ===== CREATE FORM =====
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
              <Sparkles className="w-6 h-6 text-brand-light" />
              Create New Battle
            </h1>
            <p className="text-slate-400 text-sm mt-0.5">
              Create a game where participants compete with predictions
            </p>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-[2px] battle-border-flow" />
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Prompt */}
        <div className="glass-card p-6 rounded-xl space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-brand/10 border border-brand/20">
              <MessageSquare className="w-5 h-5 text-brand" />
            </div>
            <h3 className="text-lg font-bold text-slate-200">Oracle Prompt</h3>
          </div>

          <div>
            <label htmlFor="prompt" className="block text-sm font-medium text-slate-300 mb-2">
              Question or prediction content
            </label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Will Bitcoin price exceed $100,000 by Dec 31?"
              className={cn(
                'w-full px-4 py-3 rounded-xl bg-slate-900/50 border text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/40 resize-none transition-all',
                errors.prompt ? 'border-rose-500/50' : 'border-slate-700/50 focus:border-brand/50'
              )}
              rows={4}
            />
            <div className="flex justify-between mt-1">
              {errors.prompt && (
                <p className="text-rose-400 text-sm">{errors.prompt}</p>
              )}
              <p className={cn(
                'text-xs ml-auto',
                prompt.length > 450 ? 'text-amber-400' : 'text-slate-600'
              )}>
                {prompt.length}/500
              </p>
            </div>
          </div>

          {/* Response Format */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">
              Response Format
            </label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setResponseFormat(0)}
                className={cn(
                  'flex-1 relative p-4 rounded-xl border-2 text-left transition-all duration-300 overflow-hidden',
                  responseFormat === 0
                    ? 'bg-brand/10 border-brand/50 battle-glow'
                    : 'bg-slate-900/30 border-slate-700/50 text-slate-400 hover:bg-slate-800/50 hover:border-slate-600/50'
                )}
              >
                {responseFormat === 0 && (
                  <div className="absolute top-2 right-2">
                    <Zap className="w-4 h-4 text-brand animate-vs-pulse" />
                  </div>
                )}
                <div className={cn('font-bold text-lg', responseFormat === 0 ? 'text-brand' : '')}>YES / NO</div>
                <div className="text-xs opacity-75 mt-0.5">Yes/No type questions</div>
              </button>
              <button
                type="button"
                onClick={() => setResponseFormat(1)}
                className={cn(
                  'flex-1 relative p-4 rounded-xl border-2 text-left transition-all duration-300 overflow-hidden',
                  responseFormat === 1
                    ? 'bg-brand/10 border-brand/50 battle-glow'
                    : 'bg-slate-900/30 border-slate-700/50 text-slate-400 hover:bg-slate-800/50 hover:border-slate-600/50'
                )}
              >
                {responseFormat === 1 && (
                  <div className="absolute top-2 right-2">
                    <Zap className="w-4 h-4 text-brand animate-vs-pulse" />
                  </div>
                )}
                <div className={cn('font-bold text-lg', responseFormat === 1 ? 'text-brand' : '')}>UP / DOWN</div>
                <div className="text-xs opacity-75 mt-0.5">Up/Down prediction</div>
              </button>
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
            {/* Execute At */}
            <div className="md:col-span-2">
              <label htmlFor="executeAt" className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1">
                <Calendar className="w-4 h-4 text-slate-400" />
                Execution Time
              </label>
              {/* Quick preset buttons */}
              <div className="flex flex-wrap gap-2 mb-2">
                {[
                  { label: 'In 10m', minutes: 10 },
                  { label: 'In 30m', minutes: 30 },
                  { label: 'In 1h', minutes: 60 },
                  { label: 'In 3h', minutes: 180 },
                  { label: 'In 6h', minutes: 360 },
                ].map(({ label, minutes }) => {
                  const setQuickTime = () => {
                    const t = new Date(Date.now() + minutes * 60 * 1000);
                    const pad = (n: number) => n.toString().padStart(2, '0');
                    setExecuteAt(`${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}T${pad(t.getHours())}:${pad(t.getMinutes())}`);
                  };
                  return (
                    <button
                      key={minutes}
                      type="button"
                      onClick={setQuickTime}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800/60 border border-slate-700/50 text-slate-400 hover:text-brand hover:border-brand/40 hover:bg-brand/5 transition-all"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <input
                id="executeAt"
                type="datetime-local"
                value={executeAt}
                onChange={(e) => setExecuteAt(e.target.value)}
                className={cn(
                  'w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all',
                  errors.executeAt ? 'border-rose-500/50' : 'border-slate-700/50'
                )}
              />
              {/* Time preview — show exactly what will be saved */}
              {executeAt && (() => {
                const parsed = new Date(executeAt);
                if (isNaN(parsed.getTime())) return null;
                const now = Date.now();
                const diffMs = parsed.getTime() - now;
                const diffMin = Math.round(diffMs / 60000);
                const absMin = Math.abs(diffMin);
                const h = Math.floor(absMin / 60);
                const m = absMin % 60;
                const diffStr = diffMin <= 0
                  ? 'Already passed'
                  : h > 0 ? `approx ${h}h ${m > 0 ? `${m}m` : ''}` : `approx ${m}m`;
                const timeStr = parsed.toLocaleString('en-US', {
                  year: 'numeric', month: 'long', day: 'numeric',
                  hour: '2-digit', minute: '2-digit', hour12: false,
                });
                return (
                  <p className={cn(
                    'text-xs mt-1.5 flex items-center gap-1',
                    diffMin <= 0 ? 'text-rose-400' : diffMin < 10 ? 'text-amber-400' : 'text-slate-500'
                  )}>
                    <Clock className="w-3 h-3" />
                    {timeStr} — {diffStr}
                  </p>
                );
              })()}
              {errors.executeAt && (
                <p className="text-rose-400 text-sm mt-1">{errors.executeAt}</p>
              )}
            </div>

            {/* Bet Amount */}
            <div>
              <label htmlFor="betAmount" className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1">
                <Coins className="w-4 h-4 text-amber-400" />
                Bet Amount (TOKAMAK)
              </label>
              <input
                id="betAmount"
                type="number"
                min="0.1"
                max="10000"
                step="0.1"
                value={betAmount}
                onChange={(e) => setBetAmount(e.target.value)}
                className={cn(
                  'w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all',
                  errors.betAmount ? 'border-rose-500/50' : 'border-slate-700/50'
                )}
              />
              {errors.betAmount && (
                <p className="text-rose-400 text-sm mt-1">{errors.betAmount}</p>
              )}
            </div>

            {/* Max Participants */}
            <div>
              <label htmlFor="maxParticipants" className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1">
                <Users className="w-4 h-4 text-blue-400" />
                Max Participants (optional)
              </label>
              <input
                id="maxParticipants"
                type="number"
                min="2"
                max="100"
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(e.target.value)}
                placeholder="No limit"
                className={cn(
                  'w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all',
                  errors.maxParticipants ? 'border-rose-500/50' : 'border-slate-700/50'
                )}
              />
              {errors.maxParticipants && (
                <p className="text-rose-400 text-sm mt-1">{errors.maxParticipants}</p>
              )}
            </div>

            {/* Dispute Window */}
            <div>
              <label htmlFor="disputeWindow" className="block text-sm font-medium text-slate-300 mb-2">
                Dispute Window (seconds)
              </label>
              <select
                id="disputeWindow"
                value={disputeWindow}
                onChange={(e) => setDisputeWindow(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900/50 border border-slate-700/50 text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40 transition-all"
              >
                <option value="3600">1 hour</option>
                <option value="7200">2 hours</option>
                <option value="21600">6 hours</option>
                <option value="86400">24 hours</option>
              </select>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="glass-card p-4 bg-slate-900/20 border-slate-700/30 rounded-xl">
          <div className="text-xs text-slate-500 space-y-1.5">
            <p>💡 <strong className="text-slate-400">Game Rules:</strong></p>
            <p>• Game creation is free. A 10 TOKAMAK fee is only charged when the oracle executes.</p>
            <p>• Of the tokens bet by participants, <strong className="text-emerald-400">90%</strong> is distributed to winners, and <strong className="text-slate-400">10%</strong> goes to the treasury.</p>
            <p>• After all participants sign, the game creator can start the game.</p>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !isConnected}
          className="group relative w-full py-4 rounded-xl font-bold text-white bg-gradient-brand overflow-hidden transition-all hover:shadow-lg hover:shadow-brand/20 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
          <span className="relative z-10 flex items-center justify-center gap-2">
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Creating game...
              </>
            ) : (
              <>
                <Swords className="w-5 h-5" />
                Create Battle
                <Sparkles className="w-4 h-4 animate-vs-pulse" />
              </>
            )}
          </span>
        </button>

        {!isConnected && (
          <p className="text-center text-sm text-slate-500">
            Connect your wallet to create a game
          </p>
        )}
      </form>
    </div>
  );
}
