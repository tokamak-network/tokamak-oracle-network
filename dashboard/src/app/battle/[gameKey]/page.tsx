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
  X as TwitterIcon
} from 'lucide-react';
import { Hex, parseEther } from 'viem';
import { useAccount, useBalance } from 'wagmi';
import { useOffchainBattle, useOffchainBattleGame } from '@/hooks/useOffchainBattle';
import { useOnchainBattle, useOnchainBattleGame, useBattleRewards } from '@/hooks/useOnchainBattle';
import { formatGameKey, generateGameURL } from '@/lib/battleSigning';
import { formatTimestamp } from '@/lib/format';
import { shortenAddress, cn } from '@/lib/utils';
import { GameShareCard } from '@/components/battle/GameShareCard';

export default function BattleGamePage() {
  const params = useParams();
  const router = useRouter();
  const gameKey = params.gameKey as Hex;
  
  const { address, isConnected } = useAccount();
  const { data: tonBalance } = useBalance({
    address,
    token: '0x...' as Hex, // TODO: TON token address
  });

  // Hooks
  const { game: offchainGame, loading: offchainLoading } = useOffchainBattleGame(gameKey);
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
    loading: onchainLoading, 
    confirming: onchainConfirming 
  } = useOnchainBattle();

  const { 
    game: onchainGame, 
    loading: onchainGameLoading 
  } = useOnchainBattleGame(offchainGame?.onchainGameId ?? null);

  const {
    pendingRewards,
    claimRewards,
    loading: rewardsLoading
  } = useBattleRewards(offchainGame?.onchainGameId ?? null);

  // State
  const [selectedPrediction, setSelectedPrediction] = useState<boolean | null>(null);
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [userNonce, setUserNonce] = useState<bigint | null>(null);
  const [showShareCard, setShowShareCard] = useState(false);

  // Get user participation
  const participation = useMemo(() => {
    if (!address || !offchainGame) return null;
    return getParticipation(gameKey);
  }, [address, offchainGame, gameKey, getParticipation]);

  const isUserCreator = useMemo(() => {
    return isCreator(gameKey);
  }, [isCreator, gameKey]);

  const isUserParticipating = useMemo(() => {
    return isParticipating(gameKey);
  }, [isParticipating, gameKey]);

  // Load user nonce on mount
  useEffect(() => {
    if (address) {
      getNonce(address).then(setUserNonce);
    }
  }, [address, getNonce]);

  if (offchainLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="glass-card p-8 animate-pulse">
          <div className="space-y-4">
            <div className="h-6 bg-slate-700 rounded w-1/2" />
            <div className="h-4 bg-slate-800 rounded w-3/4" />
            <div className="h-4 bg-slate-800 rounded w-1/4" />
          </div>
        </div>
      </div>
    );
  }

  if (!offchainGame) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="glass-card p-8 text-center">
          <Swords className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-300 mb-2">
            게임을 찾을 수 없습니다
          </h2>
          <p className="text-slate-500 mb-4">
            요청한 게임이 존재하지 않거나 삭제되었습니다.
          </p>
          <Link href="/battle" className="btn-primary">
            게임 목록으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  // Handle join game
  const handleJoinGame = async () => {
    if (!address || !userNonce || selectedPrediction === null) return;

    const success = await joinGame(gameKey, selectedPrediction, userNonce);
    if (success) {
      setShowJoinForm(false);
      setSelectedPrediction(null);
      // Reload nonce for future use
      getNonce(address).then(setUserNonce);
    }
  };

  // Handle start game (for creators)
  const handleStartGame = async () => {
    if (!offchainGame || !address) return;

    // Validate all participants have signatures
    const allSigned = offchainGame.participants.every(p => p.signature);
    if (!allSigned) {
      alert('모든 참가자가 서명을 완료해야 합니다');
      return;
    }

    try {
      // Prepare contract parameters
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
        nonce: BigInt(0), // Will be filled with actual nonce
        deadline: offchainGame.deadline,
      }));

      const signatures = offchainGame.participants.map(p => p.signature!);

      const gameId = await createAndStartBattle(params, participations, signatures);
      
      if (gameId !== null) {
        // Update offchain game with onchain ID
        // This would need to be implemented in the storage layer
        alert('게임이 성공적으로 시작되었습니다!');
      }
    } catch (error) {
      console.error('Failed to start game:', error);
      alert('게임 시작에 실패했습니다');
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
      `🎯 Oracle Battle에 참여하세요!\n\n"${offchainGame.prompt}"\n\n💰 베팅: ${Number(offchainGame.betAmount) / 1e18} TON\n⏰ 실행: ${new Date(Number(offchainGame.executeAt) * 1000).toLocaleDateString()}\n\n${offchainGame.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'} 예측으로 상금을 나눠가져요!\n\n#OracleBattle #Tokamak #DeFi\n\n${url}`
    );
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  const formatResponseFormat = (format: 0 | 1) => {
    return format === 0 ? 'YES/NO' : 'UP/DOWN';
  };

  const getPredictionLabel = (prediction: boolean) => {
    if (offchainGame.responseFormat === 0) {
      return prediction ? 'YES' : 'NO';
    } else {
      return prediction ? 'UP' : 'DOWN';
    }
  };

  const getPredictionColor = (prediction: boolean) => {
    return prediction 
      ? 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10'
      : 'text-rose-400 border-rose-500/20 bg-rose-500/10';
  };

  const getStatusDisplay = () => {
    if (onchainGame) {
      switch (onchainGame.status) {
        case 0: return { label: '진행 중', icon: Eye, color: 'text-amber-400' };
        case 1: return { label: '완료', icon: Trophy, color: 'text-emerald-400' };
        case 2: return { label: '실패', icon: AlertTriangle, color: 'text-rose-400' };
      }
    }
    
    switch (offchainGame.status) {
      case 'RECRUITING': return { label: '모집 중', icon: Users, color: 'text-blue-400' };
      case 'READY': return { label: '시작 가능', icon: Play, color: 'text-emerald-400' };
      case 'STARTED': return { label: '진행 중', icon: Eye, color: 'text-amber-400' };
      default: return { label: '알 수 없음', icon: AlertTriangle, color: 'text-slate-400' };
    }
  };

  const status = getStatusDisplay();
  const StatusIcon = status.icon;

  // Check if game can be started
  const canStartGame = isUserCreator && 
                      offchainGame.status === 'RECRUITING' && 
                      offchainGame.participants.length >= 2 &&
                      offchainGame.participants.every(p => p.signature);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/battle"
          className="p-2 rounded-lg hover:bg-slate-800/60 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-slate-400" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-1">
            <h1 className="page-title">Oracle Battle</h1>
            <span className={cn(
              'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium',
              status.color === 'text-blue-400' ? 'bg-blue-500/10 border border-blue-500/20' :
              status.color === 'text-emerald-400' ? 'bg-emerald-500/10 border border-emerald-500/20' :
              status.color === 'text-amber-400' ? 'bg-amber-500/10 border border-amber-500/20' :
              'bg-slate-500/10 border border-slate-500/20',
              status.color
            )}>
              <StatusIcon className="w-3 h-3" />
              {status.label}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-slate-500 text-sm font-mono">
              {formatGameKey(gameKey)}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={copyGameURL}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-all',
                  copied 
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-slate-800/50 text-slate-400 hover:text-slate-300 border border-slate-700/50'
                )}
              >
                {copied ? <CheckCircle className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
                {copied ? '복사됨' : '공유'}
              </button>
              
              <button
                onClick={() => setShowShareCard(!showShareCard)}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-slate-800/50 text-slate-400 hover:text-slate-300 border border-slate-700/50 transition-all"
              >
                {showShareCard ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {showShareCard ? '닫기' : '더보기'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Share Card */}
      {showShareCard && (
        <GameShareCard 
          game={offchainGame} 
          gameURL={generateGameURL(gameKey)}
          className="animate-in slide-in-from-top-5 duration-200"
        />
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Game Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Prompt */}
          <div className="glass-card p-6">
            <h2 className="text-xl font-semibold text-slate-200 mb-4">
              {offchainGame.prompt}
            </h2>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-slate-500">응답 형식</span>
                <p className="text-slate-300 font-medium">
                  {formatResponseFormat(offchainGame.responseFormat)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">베팅 금액</span>
                <p className="text-slate-300 font-medium">
                  {Number(offchainGame.betAmount) / 1e18} TON
                </p>
              </div>
              <div>
                <span className="text-slate-500">실행 시간</span>
                <p className="text-slate-300 font-medium">
                  {formatTimestamp(offchainGame.executeAt)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">참가자</span>
                <p className="text-slate-300 font-medium">
                  {offchainGame.participants.length}명
                  {offchainGame.maxParticipants && ` / ${offchainGame.maxParticipants}명`}
                </p>
              </div>
            </div>
          </div>

          {/* Join Form */}
          {!isUserParticipating && !isUserCreator && offchainGame.status === 'RECRUITING' && (
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-slate-200 mb-4">
                게임 참여하기
              </h3>
              
              {!showJoinForm ? (
                <button
                  onClick={() => setShowJoinForm(true)}
                  disabled={!isConnected}
                  className="btn-primary"
                >
                  예측하고 참여하기
                </button>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-slate-400 mb-3">
                      당신의 예측을 선택해주세요:
                    </p>
                    <div className="flex gap-3">
                      <button
                        onClick={() => setSelectedPrediction(true)}
                        className={cn(
                          'flex-1 p-4 rounded-lg border text-center transition-all',
                          selectedPrediction === true
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                            : 'bg-slate-900/50 border-slate-700/50 text-slate-400 hover:bg-slate-800/50'
                        )}
                      >
                        <TrendingUp className="w-6 h-6 mx-auto mb-2" />
                        <div className="font-medium">
                          {offchainGame.responseFormat === 0 ? 'YES' : 'UP'}
                        </div>
                      </button>
                      <button
                        onClick={() => setSelectedPrediction(false)}
                        className={cn(
                          'flex-1 p-4 rounded-lg border text-center transition-all',
                          selectedPrediction === false
                            ? 'bg-rose-500/10 border-rose-500/40 text-rose-400'
                            : 'bg-slate-900/50 border-slate-700/50 text-slate-400 hover:bg-slate-800/50'
                        )}
                      >
                        <TrendingDown className="w-6 h-6 mx-auto mb-2" />
                        <div className="font-medium">
                          {offchainGame.responseFormat === 0 ? 'NO' : 'DOWN'}
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={handleJoinGame}
                      disabled={selectedPrediction === null || offchainActionLoading || !userNonce}
                      className="btn-primary flex-1"
                    >
                      {offchainActionLoading ? '서명 중...' : '서명하고 참여'}
                    </button>
                    <button
                      onClick={() => {
                        setShowJoinForm(false);
                        setSelectedPrediction(null);
                      }}
                      className="btn-secondary"
                    >
                      취소
                    </button>
                  </div>
                </div>
              )}

              {!isConnected && (
                <p className="text-sm text-slate-500 mt-2">
                  참여하려면 지갑을 연결해주세요
                </p>
              )}
            </div>
          )}

          {/* Creator Actions */}
          {isUserCreator && offchainGame.status === 'RECRUITING' && (
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-slate-200 mb-4">
                게임 관리
              </h3>
              
              {canStartGame ? (
                <button
                  onClick={handleStartGame}
                  disabled={onchainLoading || onchainConfirming}
                  className="btn-primary flex items-center gap-2"
                >
                  {onchainLoading || onchainConfirming ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      {onchainLoading ? '게임 시작 중...' : '트랜잭션 확인 중...'}
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      게임 시작하기
                    </>
                  )}
                </button>
              ) : (
                <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <p className="text-amber-400 text-sm">
                    게임을 시작하려면 최소 2명의 참가자가 필요하고, 
                    모든 참가자가 서명을 완료해야 합니다.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Invite Section - Always visible for recruiting games */}
          {offchainGame.status === 'RECRUITING' && (
            <div className="glass-card p-6">
              <div className="text-center space-y-4">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <div className="p-2 rounded-lg bg-brand/10 border border-brand/30">
                    <Users className="w-5 h-5 text-brand" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-200">
                    친구들을 초대하세요!
                  </h3>
                </div>
                
                <p className="text-sm text-slate-400 mb-4">
                  더 많은 친구들과 함께 예측 배틀을 즐겨보세요.
                  현재 <span className="font-medium text-brand">{offchainGame.participants.length}명</span>이 참여중입니다.
                </p>
                
                <div className="flex flex-col sm:flex-row items-center gap-3 max-w-md mx-auto">
                  <button
                    onClick={copyGameURL}
                    className={cn(
                      'flex-1 w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border font-medium transition-all',
                      copied
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-brand/10 text-brand border-brand/40 hover:bg-brand/20'
                    )}
                  >
                    {copied ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                    {copied ? '초대 링크 복사됨!' : '초대 링크 복사'}
                  </button>
                  
                  <button
                    onClick={shareToTwitter}
                    className="flex-1 w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/30 font-medium transition-all"
                  >
                    <TwitterIcon className="w-5 h-5" />
                    Twitter 공유
                  </button>
                </div>
                
                <button
                  onClick={() => setShowShareCard(!showShareCard)}
                  className="text-xs text-slate-500 hover:text-slate-400 underline transition-colors"
                >
                  {showShareCard ? '공유 옵션 숨기기' : 'QR 코드 및 더 많은 공유 옵션 보기'}
                </button>
              </div>
            </div>
          )}

          {/* On-chain Game Status */}
          {onchainGame && (
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-slate-200 mb-4">
                게임 결과
              </h3>
              
              {onchainGame.result ? (
                <div className="space-y-3">
                  <div className="p-4 rounded-lg bg-slate-900/50 border border-slate-800/50 text-center">
                    <p className="text-slate-400 text-sm mb-1">오라클 결과</p>
                    <p className="text-2xl font-bold text-brand">
                      {onchainGame.result}
                    </p>
                  </div>
                  
                  {participation && (
                    <div className="p-3 rounded-lg border text-center">
                      <p className="text-sm text-slate-400 mb-1">당신의 예측</p>
                      <span className={cn(
                        'inline-flex items-center gap-1 px-2 py-1 rounded-md text-sm font-medium border',
                        getPredictionColor(participation.prediction)
                      )}>
                        {participation.prediction ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                        {getPredictionLabel(participation.prediction)}
                      </span>
                    </div>
                  )}

                  {/* Rewards */}
                  {pendingRewards !== null && pendingRewards > 0 && (
                    <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-emerald-400 font-medium">
                          클레임 가능한 보상
                        </span>
                        <span className="text-emerald-400 font-bold">
                          {Number(pendingRewards) / 1e18} TON
                        </span>
                      </div>
                      <button
                        onClick={() => claimRewards()}
                        disabled={rewardsLoading}
                        className="w-full btn-primary"
                      >
                        {rewardsLoading ? '클레임 중...' : '보상 받기'}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center p-4 rounded-lg bg-slate-900/50 border border-slate-800/50">
                  <Timer className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-slate-400">오라클 실행 대기 중...</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column - Participants */}
        <div className="space-y-6">
          {/* Participants List */}
          <div className="glass-card p-5">
            <h3 className="text-lg font-semibold text-slate-200 mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-brand" />
              참가자 ({offchainGame.participants.length})
            </h3>
            
            <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar">
              {offchainGame.participants.map((participant, idx) => (
                <div
                  key={participant.address}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-900/50 border border-slate-800/50"
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'w-3 h-3 rounded-full',
                      participant.signature ? 'bg-emerald-400' : 'bg-slate-600'
                    )} />
                    <div>
                      <p className="text-sm font-mono text-slate-300">
                        {shortenAddress(participant.address, 6)}
                      </p>
                      {participant.address.toLowerCase() === offchainGame.creator.toLowerCase() && (
                        <p className="text-xs text-brand">생성자</p>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <span className={cn(
                      'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium border',
                      getPredictionColor(participant.prediction)
                    )}>
                      {participant.prediction ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {getPredictionLabel(participant.prediction)}
                    </span>
                  </div>
                </div>
              ))}
              
              {offchainGame.participants.length === 0 && (
                <div className="text-center py-6 text-slate-500">
                  <Users className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                  <p className="text-sm">아직 참가자가 없습니다</p>
                </div>
              )}
            </div>
          </div>

          {/* Game Info */}
          <div className="glass-card p-5">
            <h3 className="text-lg font-semibold text-slate-200 mb-4">
              게임 정보
            </h3>
            
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">생성자</span>
                <span className="font-mono text-slate-300">
                  {shortenAddress(offchainGame.creator, 6)}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-slate-500">생성 시간</span>
                <span className="text-slate-300">
                  {formatTimestamp(BigInt(Math.floor(offchainGame.createdAt / 1000)))}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-slate-500">분쟁 윈도우</span>
                <span className="text-slate-300">
                  {Number(offchainGame.disputeWindow) / 3600}시간
                </span>
              </div>
              
              {onchainGame && (
                <div className="flex justify-between">
                  <span className="text-slate-500">오라클 요청 ID</span>
                  <span className="font-mono text-slate-300">
                    {onchainGame.oracleRequestId.toString()}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Prize Pool */}
          <div className="glass-card p-5">
            <h3 className="text-lg font-semibold text-slate-200 mb-4 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              상금 풀
            </h3>
            
            <div className="text-center space-y-2">
              <p className="text-2xl font-bold text-amber-400">
                {(Number(offchainGame.betAmount) * offchainGame.participants.length) / 1e18} TON
              </p>
              <p className="text-xs text-slate-500">
                총 베팅 금액
              </p>
              
              {offchainGame.participants.length > 0 && (
                <div className="pt-2 border-t border-slate-800/50 space-y-1 text-xs text-slate-400">
                  <p>승자 배분: {((Number(offchainGame.betAmount) * offchainGame.participants.length * 0.9) / 1e18).toFixed(1)} TON</p>
                  <p>트레저리: {((Number(offchainGame.betAmount) * offchainGame.participants.length * 0.1) / 1e18).toFixed(1)} TON</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}