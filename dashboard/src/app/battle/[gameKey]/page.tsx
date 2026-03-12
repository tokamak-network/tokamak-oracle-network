'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Users,
  Clock,
  Coins,
  Shield,
  TrendingUp,
  TrendingDown,
  Play,
  CheckCircle,
  AlertTriangle,
  Trophy,
  Eye,
  EyeOff,
  Share2,
  Copy,
  Swords,
  Timer,
  X as TwitterIcon,
  Sparkles,
  Flame,
  Zap,
} from 'lucide-react';
import { Hex, parseEther } from 'viem';
import { useAccount, useBalance } from 'wagmi';
import { contracts } from '@/config/contracts';
import { useOffchainBattle, useOffchainBattleGame } from '@/hooks/useOffchainBattle';
import { saveOffchainGame } from '@/lib/battleStorage';
import { useOnchainBattle, useOnchainBattleGame, useBattleRewards, useOracleRequestStatus, useFinalizeAndDistribute, REQUEST_STATUS_NAMES } from '@/hooks/useOnchainBattle';
import { formatGameKey, generateGameURL } from '@/lib/battleSigning';
import { formatTimestamp } from '@/lib/format';
import { shortenAddress, cn } from '@/lib/utils';
import { GameShareCard } from '@/components/battle/GameShareCard';
import { BattlePredictionSelector } from '@/components/battle/BattlePredictionSelector';
import { BattlePredictionBar } from '@/components/battle/BattlePredictionBar';
import { BattlePrizePool } from '@/components/battle/BattlePrizePool';
import { BattleCountdown } from '@/components/battle/BattleCountdown';
import { BattleParticipantAvatar } from '@/components/battle/BattleParticipantAvatar';
import { BattleResultOverlay } from '@/components/battle/BattleResultOverlay';
import { BattleOddsCard } from '@/components/battle/BattleOddsDisplay';
import { BattleSpectatorBar } from '@/components/battle/BattleSpectatorBar';
import { BattleCommentSection } from '@/components/battle/BattleCommentSection';

export default function BattleGamePage() {
  const params = useParams();
  const router = useRouter();
  const gameKey = params.gameKey as Hex;

  const { address, isConnected } = useAccount();
  const { data: tonBalance } = useBalance({
    address,
    token: contracts.mockTON.address as Hex,
  });

  // Hooks
  const { game: offchainGame, loading: offchainLoading, refreshGame } = useOffchainBattleGame(gameKey);
  const {
    joinGame,
    isParticipating,
    getParticipation,
    isCreator,
    loading: offchainActionLoading
  } = useOffchainBattle();

  const {
    createAndStartBattle,
    getNonce,
    findGameIdByKey,
    loading: onchainLoading,
    confirming: onchainConfirming
  } = useOnchainBattle();

  // Resolved on-chain game ID (from offchain state or event log lookup)
  const [resolvedGameId, setResolvedGameId] = useState<number | null>(null);

  // Auto-resolve onchainGameId when offchain state doesn't have it
  useEffect(() => {
    if (offchainGame?.onchainGameId != null) {
      setResolvedGameId(offchainGame.onchainGameId);
      return;
    }
    // Offchain game exists but no onchainGameId — look up from on-chain events
    if (offchainGame && !offchainGame.onchainGameId) {
      findGameIdByKey(gameKey).then((id) => {
        if (id !== null) {
          // Found on-chain — update offchain state so we don't look up again
          const updated = { ...offchainGame, status: 'STARTED' as const, onchainGameId: id };
          saveOffchainGame(updated);
          setResolvedGameId(id);
        }
      });
    }
  }, [offchainGame, gameKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const {
    game: onchainGame,
    loading: onchainGameLoading
  } = useOnchainBattleGame(resolvedGameId);

  const {
    pendingRewards,
    claimRewards,
    loading: rewardsLoading
  } = useBattleRewards(resolvedGameId);

  // Oracle request tracking
  const oracleRequestId = onchainGame?.oracleRequestId ?? null;
  const { info: oracleInfo } = useOracleRequestStatus(oracleRequestId);
  const {
    finalizeResult,
    distributeRewards,
    loading: settlementLoading,
    confirming: settlementConfirming,
  } = useFinalizeAndDistribute();

  // State
  const [selectedPrediction, setSelectedPrediction] = useState<boolean | null>(null);
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [userNonce, setUserNonce] = useState<bigint | null>(null);
  const [nonceLoading, setNonceLoading] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);
  const [showResult, setShowResult] = useState<'win' | 'lose' | null>(null);

  // Get user participation
  const participation = useMemo(() => {
    if (!address || !offchainGame) return null;
    return getParticipation(gameKey);
  }, [address, offchainGame, gameKey, getParticipation]);

  const isUserCreator = useMemo(() => isCreator(gameKey), [isCreator, gameKey, offchainGame]);
  const isUserParticipating = useMemo(() => isParticipating(gameKey), [isParticipating, gameKey, offchainGame]);

  // Predictions counts
  const { yesCount, noCount } = useMemo(() => {
    if (!offchainGame) return { yesCount: 0, noCount: 0 };
    const yes = offchainGame.participants.filter(p => p.prediction).length;
    return { yesCount: yes, noCount: offchainGame.participants.length - yes };
  }, [offchainGame]);

  // Check if user has enough TOKAMAK to participate
  const hasSufficientBalance = useMemo(() => {
    if (!offchainGame || !tonBalance) return false;
    return tonBalance.value >= offchainGame.betAmount;
  }, [offchainGame, tonBalance]);

  // Load user nonce on mount (fallback to 0n if contract read fails)
  useEffect(() => {
    if (address) {
      setNonceLoading(true);
      getNonce(address)
        .then(nonce => setUserNonce(nonce ?? 0n))
        .catch(() => setUserNonce(0n))
        .finally(() => setNonceLoading(false));
    }
  }, [address, getNonce]);

  if (offchainLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="glass-card p-8 animate-pulse rounded-xl">
          <div className="space-y-4">
            <div className="h-8 bg-slate-700/50 rounded w-1/2" />
            <div className="h-5 bg-slate-800/50 rounded w-3/4" />
            <div className="flex gap-4 mt-6">
              <div className="h-20 bg-slate-800/50 rounded-xl flex-1" />
              <div className="h-20 bg-slate-800/50 rounded-xl flex-1" />
              <div className="h-20 bg-slate-800/50 rounded-xl flex-1" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!offchainGame) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="glass-card p-12 text-center battle-bg-gradient rounded-xl">
          <Swords className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-300 mb-2">
            Game not found
          </h2>
          <p className="text-slate-500 mb-6">
            The requested game does not exist or has been deleted.
          </p>
          <Link href="/battle" className="btn-primary inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back to Game List
          </Link>
        </div>
      </div>
    );
  }

  // Handle join game (Approve & Ready)
  const handleJoinGame = async () => {
    if (!address) {
      alert('Please connect your wallet');
      return;
    }
    if (selectedPrediction === null) {
      alert('Please select a prediction');
      return;
    }

    const nonce = userNonce ?? 0n;

    const success = await joinGame(gameKey, selectedPrediction, nonce);
    if (success) {
      setShowJoinForm(false);
      setSelectedPrediction(null);
      // Explicitly refresh game data so prize pool / participant list updates
      await refreshGame();
      getNonce(address)
        .then(n => setUserNonce(n ?? 0n))
        .catch(() => setUserNonce(0n));
    } else {
      alert('Failed to join. Please try again.');
    }
  };

  // Handle start game
  const handleStartGame = async () => {
    if (!offchainGame || !address) return;

    const allSigned = offchainGame.participants.every(p => p.signature);
    const allPermits = offchainGame.participants.every(p => p.permitSignature);
    if (!allSigned || !allPermits) {
      alert('All participants must complete Approve & Ready');
      return;
    }

    try {
      const params = {
        gameKey: offchainGame.gameKey,
        prompt: offchainGame.prompt,
        executeAt: offchainGame.executeAt,
        betAmount: offchainGame.betAmount,
        responseFormat: offchainGame.responseFormat,
        deadline: offchainGame.deadline,
        disputeWindow: offchainGame.disputeWindow,
      };

      const participations = offchainGame.participants.map(p => ({
        gameKey: offchainGame.gameKey,
        participant: p.address,
        prediction: p.prediction,
        nonce: BigInt(p.nonce ?? '0'),
        deadline: offchainGame.deadline,
      }));

      const signatures = offchainGame.participants.map(p => p.signature!);

      const permits = offchainGame.participants.map(p => ({
        deadline: BigInt(p.permitSignature!.deadline),
        v: p.permitSignature!.v,
        r: p.permitSignature!.r,
        s: p.permitSignature!.s,
      }));

      const gameId = await createAndStartBattle(params, participations, signatures, permits);

      if (gameId !== null) {
        // Update offchain game state to reflect on-chain start
        const updatedGame = { ...offchainGame, status: 'STARTED' as const, onchainGameId: gameId };
        saveOffchainGame(updatedGame);
        await refreshGame();
        alert('Game started successfully!');
      } else {
        alert('Failed to start game (could not retrieve game ID)');
      }
    } catch (error: any) {
      console.error('Failed to start game:', error);
      // Extract revert reason from contract error
      const reason = error?.shortMessage
        || error?.cause?.shortMessage
        || error?.cause?.reason
        || error?.message
        || 'Unknown error';
      alert(`Failed to start game:\n${reason}`);
    }
  };

  // Copy game URL
  const copyGameURL = async () => {
    try {
      const url = generateGameURL(gameKey);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy URL:', error);
    }
  };

  // Share to Twitter
  const shareToTwitter = () => {
    const url = generateGameURL(gameKey);
    const text = encodeURIComponent(
      `🎯 Join the Oracle Battle!\n\n"${offchainGame.prompt}"\n\n💰 Bet: ${Number(offchainGame.betAmount) / 1e18} TOKAMAK\n⏰ Execute: ${new Date(Number(offchainGame.executeAt) * 1000).toLocaleDateString()}\n\nPredict ${offchainGame.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'} and share the prize!\n\n#OracleBattle #Tokamak #DeFi\n\n${url}`
    );
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  const formatResponseFormat = (format: 0 | 1) =>
    format === 0 ? 'YES/NO' : 'UP/DOWN';

  const getPredictionLabel = (prediction: boolean) => {
    if (offchainGame.responseFormat === 0) return prediction ? 'YES' : 'NO';
    return prediction ? 'UP' : 'DOWN';
  };

  const getPredictionColor = (prediction: boolean) =>
    prediction
      ? 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10'
      : 'text-rose-400 border-rose-500/20 bg-rose-500/10';

  const getStatusDisplay = () => {
    if (onchainGame) {
      switch (onchainGame.status) {
        case 0: return { label: 'In Progress', icon: Eye, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' };
        case 1: return { label: 'Completed', icon: Trophy, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
        case 2: return { label: 'Failed', icon: AlertTriangle, color: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/20' };
      }
    }

    switch (offchainGame.status) {
      case 'RECRUITING': return { label: 'Recruiting', icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' };
      case 'READY': return { label: 'Ready', icon: Play, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
      case 'STARTED': return { label: 'In Progress', icon: Eye, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' };
      default: return { label: 'Unknown', icon: AlertTriangle, color: 'text-slate-400', bg: 'bg-slate-500/10 border-slate-500/20' };
    }
  };

  const status = getStatusDisplay();
  const StatusIcon = status.icon;
  const canStartGame = isUserCreator &&
    offchainGame.status === 'RECRUITING' &&
    offchainGame.participants.length >= 2 &&
    offchainGame.participants.every(p => p.signature && p.permitSignature);

  const totalPool = (Number(offchainGame.betAmount) * offchainGame.participants.length) / 1e18;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Result Overlay */}
      <BattleResultOverlay
        result={showResult}
        rewardAmount={pendingRewards ? Number(pendingRewards) / 1e18 : undefined}
        onClose={() => setShowResult(null)}
      />

      {/* ===== ARENA HEADER ===== */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/30">
        <div className="absolute inset-0 battle-bg-gradient" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#07070d]/60" />

        <div className="relative z-10 p-6 md:p-8">
          {/* Back + Status */}
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/battle"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/30 text-slate-400 hover:text-slate-200 transition-colors text-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              List
            </Link>

            <div className="flex items-center gap-2">
              <span className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border',
                status.bg,
                status.color
              )}>
                <StatusIcon className="w-3.5 h-3.5" />
                {status.label}
              </span>

              {isUserCreator && (
                <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-brand/10 text-brand border border-brand/20">
                  👑 Creator
                </span>
              )}
              {isUserParticipating && (
                <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  ⚔️ Joined
                </span>
              )}
              {!isUserParticipating && isConnected && (
                <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-500/10 text-slate-400 border border-slate-600/20">
                  👁 Spectating
                </span>
              )}
            </div>
          </div>

          {/* Prompt (Hero) */}
          <h1 className="text-2xl md:text-3xl font-black text-slate-100 leading-tight mb-3">
            {offchainGame.prompt}
          </h1>

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-brand/10 text-brand border border-brand/20">
              {formatResponseFormat(offchainGame.responseFormat)}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              {formatGameKey(gameKey)}
            </span>

            {/* Share buttons */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                onClick={copyGameURL}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                  copied
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-300 border border-slate-700/40'
                )}
              >
                {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Share'}
              </button>
              <button
                onClick={shareToTwitter}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/20 transition-all"
              >
                <TwitterIcon className="w-3.5 h-3.5" />
                Twitter
              </button>
              <button
                onClick={() => setShowShareCard(!showShareCard)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800/60 text-slate-400 hover:text-slate-300 border border-slate-700/40 transition-all"
              >
                {showShareCard ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showShareCard ? 'Close' : 'More'}
              </button>
            </div>
          </div>

          {/* Quick stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: Coins, label: 'Bet', value: `${Number(offchainGame.betAmount) / 1e18} TOKAMAK`, color: 'text-amber-400' },
              { icon: Users, label: 'Players', value: `${offchainGame.participants.length}${offchainGame.maxParticipants ? ` / ${offchainGame.maxParticipants}` : ''}`, color: 'text-blue-400' },
              { icon: Trophy, label: 'Prize Pool', value: `${totalPool.toFixed(1)} TOKAMAK`, color: 'text-emerald-400' },
              { icon: Clock, label: 'Execute At', value: formatTimestamp(offchainGame.executeAt), color: 'text-slate-300' },
            ].map((stat, i) => (
              <div
                key={i}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-900/50 border border-slate-800/40 slide-in-up"
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <div className="p-1.5 rounded-lg bg-slate-800/60">
                  <stat.icon className={cn('w-4 h-4', stat.color)} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 font-medium">{stat.label}</p>
                  <p className={cn('text-sm font-bold', stat.color)}>{stat.value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-[2px] battle-border-flow" />
      </div>

      {/* Share Card */}
      {showShareCard && (
        <GameShareCard
          game={offchainGame}
          gameURL={generateGameURL(gameKey)}
          className="animate-in slide-in-from-top-5 duration-200"
        />
      )}

      {/* ===== MAIN CONTENT ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-6">

          {/* Spectator Bar */}
          <BattleSpectatorBar
            game={offchainGame}
            isParticipating={isUserParticipating}
            onchainStatus={onchainGame?.status ?? null}
          />

          {/* Prediction Distribution */}
          {offchainGame.participants.length > 0 && (
            <div className="glass-card p-6 rounded-xl">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-1.5 rounded-lg bg-brand/10 border border-brand/20">
                  <Zap className="w-4 h-4 text-brand" />
                </div>
                <h3 className="text-lg font-bold text-slate-200">Prediction Status</h3>
                {offchainGame.participants.length >= 4 && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 text-[10px] font-bold">
                    <Flame className="w-3 h-3" /> HOT
                  </span>
                )}
              </div>
              <BattlePredictionBar
                yesCount={yesCount}
                noCount={noCount}
                responseFormat={offchainGame.responseFormat}
                size="lg"
              />
            </div>
          )}

          {/* Odds Card */}
          <BattleOddsCard
            yesCount={yesCount}
            noCount={noCount}
            betAmount={Number(offchainGame.betAmount) / 1e18}
            responseFormat={offchainGame.responseFormat}
            selectedPrediction={participation?.prediction ?? selectedPrediction}
          />

          {/* Countdown */}
          <BattleCountdown
            executeAt={offchainGame.executeAt}
            variant="card"
          />

          {/* Approve & Ready Form — for anyone (creator included) who hasn't participated yet */}
          {!isUserParticipating && offchainGame.status === 'RECRUITING' && (
            <div className="glass-card p-6 rounded-xl overflow-hidden relative">
              {/* Background accent */}
              <div className="absolute inset-0 battle-bg-vs opacity-50 pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
                  <div className={cn(
                    'p-2 rounded-lg',
                    isUserCreator ? 'bg-gradient-to-br from-brand to-brand-cyan' : 'bg-gradient-brand'
                  )}>
                    {isUserCreator ? <Shield className="w-5 h-5 text-white" /> : <Swords className="w-5 h-5 text-white" />}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-200">Approve & Ready</h3>
                    <p className="text-xs text-slate-500">
                      {isUserCreator
                        ? 'As the game creator, select a prediction and approve participation'
                        : 'Select a prediction and sign to become a participant'}
                    </p>
                  </div>
                  {isUserCreator && (
                    <span className="ml-auto px-2 py-1 rounded-lg text-[10px] font-bold bg-brand/10 text-brand border border-brand/20">
                      👑 Creator
                    </span>
                  )}
                </div>

                {!showJoinForm ? (
                  <div className="space-y-2">
                    <button
                      onClick={() => setShowJoinForm(true)}
                      disabled={!isConnected || !hasSufficientBalance}
                      className={cn(
                        'group relative w-full py-4 rounded-xl font-bold text-white overflow-hidden transition-all hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed',
                        isUserCreator
                          ? 'bg-gradient-to-r from-brand to-brand-cyan hover:shadow-brand/20'
                          : 'bg-gradient-brand hover:shadow-brand/20'
                      )}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
                      <span className="relative z-10 flex items-center justify-center gap-2">
                        <CheckCircle className="w-5 h-5" />
                        Approve & Ready
                      </span>
                    </button>
                    {isConnected && !hasSufficientBalance && (
                      <p className="text-xs text-rose-400 text-center flex items-center justify-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Insufficient TOKAMAK balance — Required: {Number(offchainGame.betAmount) / 1e18} TOKAMAK, Balance: {tonBalance ? (Number(tonBalance.value) / 1e18).toFixed(1) : '0'} TOKAMAK
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div>
                      <p className="text-sm font-medium text-slate-300 mb-3">
                        Select your prediction:
                      </p>
                      <BattlePredictionSelector
                        responseFormat={offchainGame.responseFormat}
                        selected={selectedPrediction}
                        onSelect={setSelectedPrediction}
                        disabled={offchainActionLoading}
                        yesCount={yesCount}
                        noCount={noCount}
                        betAmount={Number(offchainGame.betAmount) / 1e18}
                      />
                    </div>

                    {selectedPrediction !== null && (
                      <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/40 text-center slide-in-up">
                        <p className="text-xs text-slate-500">Selected Prediction</p>
                        <p className={cn(
                          'text-lg font-black',
                          selectedPrediction ? 'text-emerald-400' : 'text-rose-400'
                        )}>
                          {getPredictionLabel(selectedPrediction)}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Bet Amount: {Number(offchainGame.betAmount) / 1e18} TOKAMAK
                        </p>
                      </div>
                    )}

                    {!hasSufficientBalance && (
                      <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 text-center">
                        <p className="text-xs text-rose-400 flex items-center justify-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                          Insufficient TOKAMAK balance — Required: {Number(offchainGame.betAmount) / 1e18} TOKAMAK, Balance: {tonBalance ? (Number(tonBalance.value) / 1e18).toFixed(1) : '0'} TOKAMAK
                        </p>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button
                        onClick={handleJoinGame}
                        disabled={selectedPrediction === null || offchainActionLoading || nonceLoading || !hasSufficientBalance}
                        className={cn(
                          'flex-1 py-3 font-bold flex items-center justify-center gap-2 rounded-xl text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed',
                          isUserCreator
                            ? 'bg-gradient-to-r from-brand to-brand-cyan hover:shadow-lg hover:shadow-brand/20'
                            : 'btn-primary'
                        )}
                      >
                        {offchainActionLoading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            Signing...
                          </>
                        ) : nonceLoading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            Preparing...
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-4 h-4" />
                            Approve & Ready
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setShowJoinForm(false);
                          setSelectedPrediction(null);
                        }}
                        className="btn-secondary px-6"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {!isConnected && (
                  <p className="text-sm text-slate-500 mt-3 text-center">
                    Connect your wallet to participate
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Creator Actions — only visible after creator has participated */}
          {isUserCreator && isUserParticipating && offchainGame.status === 'RECRUITING' && (
            <div className="glass-card p-6 rounded-xl">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 rounded-lg bg-brand/10 border border-brand/20">
                  <Shield className="w-5 h-5 text-brand" />
                </div>
                <h3 className="text-lg font-bold text-slate-200">Game Management</h3>
              </div>

              {canStartGame ? (
                <button
                  onClick={handleStartGame}
                  disabled={onchainLoading || onchainConfirming}
                  className="group relative w-full py-4 rounded-xl font-bold text-white overflow-hidden transition-all"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-emerald-500" />
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    {onchainLoading || onchainConfirming ? (
                      <>
                        <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        {onchainLoading ? 'Starting game...' : 'Confirming transaction...'}
                      </>
                    ) : (
                      <>
                        <Play className="w-5 h-5" />
                        Start Game
                        <Sparkles className="w-4 h-4 animate-vs-pulse" />
                      </>
                    )}
                  </span>
                </button>
              ) : (
                <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-amber-400 mb-1">Start conditions not met</p>
                      <ul className="text-xs text-slate-400 space-y-1">
                        <li className={cn(offchainGame.participants.length >= 2 ? 'text-emerald-400' : '')}>
                          {offchainGame.participants.length >= 2 ? '✓' : '○'} Minimum 2 participants (currently {offchainGame.participants.length})
                        </li>
                        <li className={cn(offchainGame.participants.every(p => p.signature && p.permitSignature) ? 'text-emerald-400' : '')}>
                          {offchainGame.participants.every(p => p.signature && p.permitSignature) ? '✓' : '○'} All participants Approve & Ready completed
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Invite Section */}
          {offchainGame.status === 'RECRUITING' && (
            <div className="glass-card p-6 rounded-xl overflow-hidden relative">
              <div className="absolute inset-0 bg-gradient-to-r from-brand/3 to-brand-cyan/3 pointer-events-none" />

              <div className="relative z-10 text-center space-y-4">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <div className="p-2.5 rounded-xl bg-brand/10 border border-brand/30 beacon-blue">
                    <Users className="w-6 h-6 text-brand-light" />
                  </div>
                </div>

                <h3 className="text-xl font-bold text-slate-200">
                  Invite your friends!
                </h3>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Enjoy prediction battles with more friends.
                  Currently <span className="font-bold text-brand">{offchainGame.participants.length}</span> participants have joined.
                </p>

                <div className="flex flex-col sm:flex-row items-center gap-3 max-w-md mx-auto">
                  <button
                    onClick={copyGameURL}
                    className={cn(
                      'flex-1 w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border font-bold transition-all',
                      copied
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-brand/10 text-brand border-brand/40 hover:bg-brand/20 hover:scale-[1.02]'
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

                <button
                  onClick={() => setShowShareCard(!showShareCard)}
                  className="text-xs text-slate-500 hover:text-slate-400 underline transition-colors"
                >
                  {showShareCard ? 'Hide share options' : 'View QR code & more share options'}
                </button>
              </div>
            </div>
          )}

          {/* On-chain Game Status / Results */}
          {onchainGame && (
            <div className="glass-card p-6 rounded-xl">
              <div className="flex items-center gap-2 mb-5">
                <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <Trophy className="w-5 h-5 text-emerald-400" />
                </div>
                <h3 className="text-lg font-bold text-slate-200">Game Result</h3>
                {oracleInfo && (
                  <span className={cn(
                    'ml-auto px-2.5 py-1 rounded-lg text-[10px] font-bold border',
                    oracleInfo.status === 0 ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                    oracleInfo.status === 1 ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                    oracleInfo.status === 2 ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                    oracleInfo.status === 3 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                    'bg-rose-500/10 text-rose-400 border-rose-500/20'
                  )}>
                    Oracle: {REQUEST_STATUS_NAMES[oracleInfo.status] ?? 'Unknown'}
                  </span>
                )}
              </div>

              {/* ── Phase 1: Oracle result submitted, dispute window active ── */}
              {oracleInfo?.submittedResult && !onchainGame.result && (
                <div className="space-y-4">
                  {/* Submitted result */}
                  <div className="p-6 rounded-xl bg-gradient-to-r from-amber-500/5 to-brand/5 border border-amber-500/20 text-center">
                    <p className="text-sm text-amber-400 mb-2">Agent Submitted Result</p>
                    <p className="text-4xl font-black text-amber-400 drop-shadow-[0_0_12px_rgba(245,158,11,0.3)]">
                      {oracleInfo.submittedResult}
                    </p>
                    <p className="text-xs text-slate-500 mt-2">
                      Submitted by Agent #{oracleInfo.submitterAgentId}
                    </p>
                  </div>

                  {/* User prediction match */}
                  {participation && (
                    <div className={cn(
                      'p-4 rounded-xl border text-center',
                      (oracleInfo.submittedResult === 'YES' || oracleInfo.submittedResult === 'UP') === participation.prediction
                        ? 'border-emerald-500/20 bg-emerald-500/5'
                        : 'border-rose-500/20 bg-rose-500/5'
                    )}>
                      <p className="text-sm text-slate-400 mb-2">Your Prediction</p>
                      <span className={cn(
                        'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-lg font-black border',
                        getPredictionColor(participation.prediction)
                      )}>
                        {participation.prediction ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                        {getPredictionLabel(participation.prediction)}
                      </span>
                      <p className="text-xs mt-2 font-bold">
                        {(oracleInfo.submittedResult === 'YES' || oracleInfo.submittedResult === 'UP') === participation.prediction
                          ? <span className="text-emerald-400">🎉 Prediction correct!</span>
                          : <span className="text-rose-400">💀 Prediction missed</span>}
                      </p>
                    </div>
                  )}

                  {/* Dispute window countdown */}
                  {oracleInfo.disputeDeadline && (() => {
                    const now = Math.floor(Date.now() / 1000);
                    const remaining = oracleInfo.disputeDeadline! - now;
                    const isExpired = remaining <= 0;

                    return (
                      <div className={cn(
                        'p-4 rounded-xl border',
                        isExpired ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-slate-700/30 bg-slate-900/50'
                      )}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-slate-400 flex items-center gap-1.5">
                            <Shield className="w-4 h-4" />
                            Dispute Window
                          </span>
                          {isExpired ? (
                            <span className="text-xs font-bold text-emerald-400">✅ Expired</span>
                          ) : (
                            <DisputeCountdown deadline={oracleInfo.disputeDeadline!} />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600">
                          {isExpired
                            ? 'The dispute window has expired. You can finalize the result and distribute rewards.'
                            : 'You can challenge the result during the dispute window.'}
                        </p>

                        {/* Finalize + Distribute buttons */}
                        {/* Show when Submitted(1) — needs finalize+distribute;
                            or when Finalized(3) but game not yet distributed — needs distribute only */}
                        {isExpired && (oracleInfo.status === 1 || (oracleInfo.status === 3 && !onchainGame.rewardsDistributed)) && (
                          <button
                            onClick={async () => {
                              // Step 1: Finalize (skip if already finalized)
                              if (oracleInfo.status === 1) {
                                const ok = await finalizeResult(onchainGame.oracleRequestId);
                                if (!ok) {
                                  alert('Failed to finalize result.');
                                  return;
                                }
                                alert('Result finalized! Now distributing rewards...');
                              }
                              // Step 2: Distribute
                              const ok2 = await distributeRewards(onchainGame.gameId);
                              if (ok2) {
                                alert('🎉 Rewards have been distributed!');
                                // Refresh on-chain state
                                window.location.reload();
                              } else {
                                alert('Failed to distribute rewards.');
                              }
                            }}
                            disabled={settlementLoading || settlementConfirming}
                            className="group relative w-full mt-3 py-3 rounded-xl font-bold text-white overflow-hidden transition-all"
                          >
                            <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-emerald-500" />
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
                            <span className="relative z-10 flex items-center justify-center gap-2">
                              {settlementLoading || settlementConfirming ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                  {settlementLoading ? 'Processing...' : 'Confirming transaction...'}
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="w-4 h-4" />
                                  Finalize Result & Distribute Rewards
                                </>
                              )}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* ── Phase 2: Game result finalized (after distributeBattleRewards) ── */}
              {onchainGame.result ? (
                <div className="space-y-4">
                  <div className="p-6 rounded-xl bg-gradient-to-r from-brand/5 to-brand-cyan/5 border border-brand/20 text-center">
                    <p className="text-sm text-slate-400 mb-2">Final Confirmed Result</p>
                    <p className="text-4xl font-black text-brand drop-shadow-[0_0_12px_rgba(139,92,246,0.3)]">
                      {onchainGame.result}
                    </p>
                  </div>

                  {participation && (
                    <div className="p-4 rounded-xl border text-center">
                      <p className="text-sm text-slate-400 mb-2">Your Prediction</p>
                      <span className={cn(
                        'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-lg font-black border',
                        getPredictionColor(participation.prediction)
                      )}>
                        {participation.prediction ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                        {getPredictionLabel(participation.prediction)}
                      </span>
                    </div>
                  )}

                  {/* Prize breakdown */}
                  {onchainGame.participants.length > 0 && (
                    <div className="p-4 rounded-xl border border-slate-800/40 bg-slate-900/30">
                      <p className="text-xs font-bold text-slate-400 mb-3">💰 Prize Calculation Breakdown</p>
                      <div className="space-y-1.5 text-[11px] font-mono">
                        {(() => {
                          const betAmt = Number(onchainGame.betAmount) / 1e18;
                          const pCount = onchainGame.participants.length;
                          const totalEscrow = betAmt * pCount;
                          const oracleFee = 10;
                          const distributable = totalEscrow - oracleFee;
                          const treasuryFee = distributable * 0.1;
                          const prizePool = distributable - treasuryFee;
                          return (
                            <>
                              <div className="flex justify-between">
                                <span className="text-slate-500">{pCount} participants × {betAmt} TOKAMAK</span>
                                <span className="text-slate-300">{totalEscrow} TOKAMAK</span>
                              </div>
                              <div className="flex justify-between text-amber-400/70">
                                <span>Oracle registration fee</span>
                                <span>-{oracleFee} TOKAMAK</span>
                              </div>
                              <div className="flex justify-between text-amber-400/70">
                                <span>Treasury fee (10%)</span>
                                <span>-{treasuryFee.toFixed(1)} TOKAMAK</span>
                              </div>
                              <div className="border-t border-slate-800 my-1" />
                              <div className="flex justify-between text-emerald-400 font-bold">
                                <span>Winner prize pool</span>
                                <span>{prizePool.toFixed(1)} TOKAMAK</span>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {pendingRewards !== null && pendingRewards > 0n && (
                    <div className="p-5 rounded-xl bg-gradient-to-r from-emerald-500/5 to-amber-500/5 border border-emerald-500/20 battle-glow-emerald">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-5 h-5 text-emerald-400 animate-vs-pulse" />
                          <span className="text-emerald-400 font-bold">Claimable Rewards</span>
                        </div>
                        <span className="text-2xl font-black text-emerald-400">
                          {(Number(pendingRewards) / 1e18).toFixed(1)} TOKAMAK
                        </span>
                      </div>
                      <button
                        onClick={() => claimRewards()}
                        disabled={rewardsLoading}
                        className="group relative w-full py-3 rounded-xl font-bold text-white overflow-hidden transition-all"
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-emerald-500" />
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
                        <span className="relative z-10">
                          {rewardsLoading ? 'Claiming...' : '🎉 Claim Rewards'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              ) : !oracleInfo?.submittedResult && (
                /* ── Phase 0: Waiting for oracle agents ── */
                <div className="text-center p-8 rounded-xl bg-slate-900/50 border border-slate-800/40">
                  <div className="relative inline-block mb-4">
                    <Timer className="w-12 h-12 text-slate-600" />
                    <div className="absolute inset-0 animate-ping opacity-20">
                      <Timer className="w-12 h-12 text-brand" />
                    </div>
                  </div>
                  <p className="text-slate-400 font-medium">Waiting for oracle execution...</p>
                  <p className="text-xs text-slate-600 mt-1">Agents will submit results when the execution time arrives</p>
                  {oracleInfo && (
                    <p className="text-xs text-slate-500 mt-2">
                      Oracle Request #{Number(oracleInfo.requestId)} · {REQUEST_STATUS_NAMES[oracleInfo.status]}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Comment Section */}
          <BattleCommentSection
            gameKey={gameKey}
            participants={offchainGame.participants}
            responseFormat={offchainGame.responseFormat}
          />
        </div>

        {/* ===== RIGHT COLUMN ===== */}
        <div className="space-y-6">

          {/* Prize Pool */}
          <BattlePrizePool
            betAmount={offchainGame.betAmount}
            participantCount={offchainGame.participants.length}
          />

          {/* Participants List */}
          <div className="glass-card rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-800/40">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-200 flex items-center gap-2">
                  <Users className="w-5 h-5 text-brand" />
                  Participants
                </h3>
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-brand/10 text-brand border border-brand/20">
                  {offchainGame.participants.length}
                  {offchainGame.maxParticipants && ` / ${offchainGame.maxParticipants}`}
                </span>
              </div>
            </div>

            <div className="p-3 space-y-1.5 max-h-96 overflow-y-auto custom-scrollbar">
              {offchainGame.participants.map((participant, idx) => (
                <div
                  key={participant.address}
                  className={cn(
                    'flex items-center justify-between p-3 rounded-xl transition-all duration-200 join-pop',
                    'bg-slate-900/40 border border-slate-800/30 hover:bg-slate-800/40',
                    participant.address.toLowerCase() === address?.toLowerCase() && 'border-brand/30 bg-brand/5'
                  )}
                  style={{ animationDelay: `${idx * 0.05}s` }}
                >
                  <div className="flex items-center gap-3">
                    <BattleParticipantAvatar
                      address={participant.address}
                      size="md"
                      prediction={participant.prediction}
                    />
                    <div>
                      <p className="text-sm font-mono font-medium text-slate-300">
                        {shortenAddress(participant.address, 6)}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {participant.address.toLowerCase() === offchainGame.creator.toLowerCase() && (
                          <span className="text-[10px] font-bold text-brand">👑 Creator</span>
                        )}
                        {participant.address.toLowerCase() === address?.toLowerCase() && (
                          <span className="text-[10px] font-bold text-amber-400">⭐ Me</span>
                        )}
                        <span className={cn(
                          'w-2 h-2 rounded-full',
                          participant.signature ? 'bg-emerald-400' : 'bg-slate-600 animate-pulse'
                        )} />
                        <span className="text-[10px] text-slate-500">
                          {participant.signature ? 'Signed' : 'Pending'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border',
                    getPredictionColor(participant.prediction)
                  )}>
                    {participant.prediction ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {getPredictionLabel(participant.prediction)}
                  </span>
                </div>
              ))}

              {offchainGame.participants.length === 0 && (
                <div className="text-center py-8 text-slate-500">
                  <Users className="w-10 h-10 mx-auto mb-3 text-slate-600" />
                  <p className="text-sm font-medium">No participants yet</p>
                  <p className="text-xs text-slate-600 mt-1">Join with Approve & Ready!</p>
                </div>
              )}
            </div>
          </div>

          {/* Game Info */}
          <div className="glass-card p-5 rounded-xl">
            <h3 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-slate-400" />
              Game Info
            </h3>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                <span className="text-slate-500">Creator</span>
                <span className="font-mono text-slate-300 text-xs">
                  {shortenAddress(offchainGame.creator, 6)}
                </span>
              </div>

              <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                <span className="text-slate-500">Created At</span>
                <span className="text-slate-300 text-xs">
                  {formatTimestamp(BigInt(Math.floor(offchainGame.createdAt / 1000)))}
                </span>
              </div>

              <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                <span className="text-slate-500">Dispute Window</span>
                <span className="text-slate-300 text-xs">
                  {Number(offchainGame.disputeWindow) / 3600}h
                </span>
              </div>

              {onchainGame && (
                <div className="flex justify-between items-center p-2.5 rounded-lg bg-slate-900/30">
                  <span className="text-slate-500">Oracle Request ID</span>
                  <span className="font-mono text-slate-300 text-xs">
                    #{onchainGame.oracleRequestId.toString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Small inline countdown for dispute deadline */
function DisputeCountdown({ deadline }: { deadline: number }) {
  const [remaining, setRemaining] = useState(() => deadline - Math.floor(Date.now() / 1000));

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining(deadline - Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  if (remaining <= 0) return <span className="text-xs font-bold text-emerald-400">✅ Expired</span>;

  const h = Math.floor(remaining / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const s = remaining % 60;

  return (
    <span className="text-xs font-mono font-bold text-amber-400 tabular-nums">
      {h > 0 && `${h}:`}{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')} left
    </span>
  );
}
