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
  Share2,
  Copy,
  CheckCircle,
  Swords,
  X as TwitterIcon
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
      newErrors.prompt = '프롬프트를 입력해주세요';
    } else if (prompt.length > 500) {
      newErrors.prompt = '프롬프트는 500자 이내로 입력해주세요';
    }

    if (!executeAt) {
      newErrors.executeAt = '실행 시간을 선택해주세요';
    } else {
      const executeTime = new Date(executeAt);
      const now = new Date();
      if (executeTime <= now) {
        newErrors.executeAt = '실행 시간은 현재보다 미래여야 합니다';
      } else if (executeTime.getTime() - now.getTime() < 10 * 60 * 1000) {
        newErrors.executeAt = '실행 시간은 최소 10분 후로 설정해주세요';
      }
    }

    if (!betAmount || parseFloat(betAmount) <= 0) {
      newErrors.betAmount = '베팅 금액을 입력해주세요';
    } else if (parseFloat(betAmount) > 10000) {
      newErrors.betAmount = '베팅 금액이 너무 큽니다 (최대 10,000 TON)';
    }

    if (maxParticipants && parseInt(maxParticipants) < 2) {
      newErrors.maxParticipants = '최소 2명 이상이어야 합니다';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected) {
      alert('지갑을 연결해주세요');
      return;
    }

    if (!validateForm()) {
      return;
    }

    try {
      const executeTime = BigInt(Math.floor(new Date(executeAt).getTime() / 1000));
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
        alert('게임 생성에 실패했습니다');
      }
    } catch (error) {
      console.error('Failed to create game:', error);
      alert('게임 생성에 실패했습니다');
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
      `🎯 새로운 Oracle Battle을 만들었어요!\n\n"${createdGame.prompt}"\n\n💰 베팅: ${Number(createdGame.betAmount) / 1e18} TON\n⏰ 실행: ${new Date(Number(createdGame.executeAt) * 1000).toLocaleDateString()}\n\n${createdGame.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'} 예측으로 상금을 나눠가져요!\n\n#OracleBattle #Tokamak #DeFi\n\n${gameURL}`
    );
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  // Set default execute time (1 hour from now)
  useEffect(() => {
    const defaultTime = new Date();
    defaultTime.setHours(defaultTime.getHours() + 1);
    setExecuteAt(defaultTime.toISOString().slice(0, 16)); // YYYY-MM-DDTHH:mm
  }, []);

  if (createdGameKey) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Success Header */}
        <div className="glass-card p-6 text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <CheckCircle className="w-8 h-8 text-emerald-400" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-slate-200 mb-2">
            게임이 생성되었습니다!
          </h1>
          <p className="text-slate-400 mb-4">
            참가자들에게 링크를 공유해서 게임을 시작해보세요
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-800/50 border border-slate-700/50">
            <Swords className="w-4 h-4 text-brand" />
            <span className="text-sm font-medium text-slate-300">
              게임 ID: {formatGameKey(createdGameKey as Hex)}
            </span>
          </div>
        </div>

        {/* Quick Share Actions */}
        <div className="glass-card p-6 space-y-4">
          <h3 className="text-lg font-semibold text-slate-200 text-center">
            🎉 게임이 생성되었습니다!
          </h3>
          <p className="text-sm text-slate-400 text-center">
            친구들을 초대해서 함께 예측 배틀을 시작하세요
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
        </div>

        {/* Advanced Share Options */}
        {createdGame && (
          <div className="space-y-3">
            <button
              onClick={() => setShowAdvancedShare(!showAdvancedShare)}
              className="w-full text-center text-sm text-slate-500 hover:text-slate-400 underline transition-colors"
            >
              {showAdvancedShare ? '고급 공유 옵션 숨기기' : 'QR 코드 및 고급 공유 옵션 보기'}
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
            className="btn-primary flex-1 flex items-center justify-center gap-2"
          >
            <Swords className="w-4 h-4" />
            게임 페이지로 이동
          </button>
          <Link
            href="/battle"
            className="btn-secondary flex items-center justify-center gap-2"
          >
            목록으로
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/battle"
          className="p-2 rounded-lg hover:bg-slate-800/60 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-slate-400" />
        </Link>
        <div>
          <h1 className="page-title">새 오라클 배틀 만들기</h1>
          <p className="text-slate-400 text-sm">
            참가자들이 예측으로 경쟁할 수 있는 게임을 만드세요
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Prompt */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-brand" />
            <h3 className="text-lg font-semibold text-slate-200">오라클 프롬프트</h3>
          </div>
          
          <div>
            <label htmlFor="prompt" className="block text-sm font-medium text-slate-300 mb-2">
              질문 또는 예측 내용
            </label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="예: 비트코인 가격이 12월 31일 $100,000을 넘을까요?"
              className={cn(
                'w-full px-3 py-3 rounded-lg bg-slate-900/50 border text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/40 resize-none',
                errors.prompt ? 'border-rose-500/50' : 'border-slate-700/50'
              )}
              rows={4}
            />
            {errors.prompt && (
              <p className="text-rose-400 text-sm mt-1">{errors.prompt}</p>
            )}
          </div>

          {/* Response Format */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              응답 형식
            </label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setResponseFormat(0)}
                className={cn(
                  'flex-1 p-3 rounded-lg border text-left transition-all',
                  responseFormat === 0
                    ? 'bg-brand/10 border-brand/40 text-brand'
                    : 'bg-slate-900/30 border-slate-700/50 text-slate-400 hover:bg-slate-800/50'
                )}
              >
                <div className="font-medium">YES / NO</div>
                <div className="text-xs opacity-75">예/아니오 형태의 질문</div>
              </button>
              <button
                type="button"
                onClick={() => setResponseFormat(1)}
                className={cn(
                  'flex-1 p-3 rounded-lg border text-left transition-all',
                  responseFormat === 1
                    ? 'bg-brand/10 border-brand/40 text-brand'
                    : 'bg-slate-900/30 border-slate-700/50 text-slate-400 hover:bg-slate-800/50'
                )}
              >
                <div className="font-medium">UP / DOWN</div>
                <div className="text-xs opacity-75">상승/하락 예측</div>
              </button>
            </div>
          </div>
        </div>

        {/* Game Settings */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-brand" />
            <h3 className="text-lg font-semibold text-slate-200">게임 설정</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Execute At */}
            <div>
              <label htmlFor="executeAt" className="block text-sm font-medium text-slate-300 mb-2">
                <Calendar className="w-4 h-4 inline mr-1" />
                실행 시간
              </label>
              <input
                id="executeAt"
                type="datetime-local"
                value={executeAt}
                onChange={(e) => setExecuteAt(e.target.value)}
                className={cn(
                  'w-full px-3 py-2 rounded-lg bg-slate-900/50 border text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40',
                  errors.executeAt ? 'border-rose-500/50' : 'border-slate-700/50'
                )}
              />
              {errors.executeAt && (
                <p className="text-rose-400 text-sm mt-1">{errors.executeAt}</p>
              )}
            </div>

            {/* Bet Amount */}
            <div>
              <label htmlFor="betAmount" className="block text-sm font-medium text-slate-300 mb-2">
                <Coins className="w-4 h-4 inline mr-1" />
                베팅 금액 (TON)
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
                  'w-full px-3 py-2 rounded-lg bg-slate-900/50 border text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40',
                  errors.betAmount ? 'border-rose-500/50' : 'border-slate-700/50'
                )}
              />
              {errors.betAmount && (
                <p className="text-rose-400 text-sm mt-1">{errors.betAmount}</p>
              )}
            </div>

            {/* Max Participants */}
            <div>
              <label htmlFor="maxParticipants" className="block text-sm font-medium text-slate-300 mb-2">
                <Users className="w-4 h-4 inline mr-1" />
                최대 참가자 (선택사항)
              </label>
              <input
                id="maxParticipants"
                type="number"
                min="2"
                max="100"
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(e.target.value)}
                placeholder="제한 없음"
                className={cn(
                  'w-full px-3 py-2 rounded-lg bg-slate-900/50 border text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/40',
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
                분쟁 윈도우 (초)
              </label>
              <select
                id="disputeWindow"
                value={disputeWindow}
                onChange={(e) => setDisputeWindow(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900/50 border border-slate-700/50 text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand/40"
              >
                <option value="3600">1시간</option>
                <option value="7200">2시간</option>
                <option value="21600">6시간</option>
                <option value="86400">24시간</option>
              </select>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="glass-card p-4 bg-slate-900/20 border-slate-700/30">
          <div className="text-xs text-slate-500 space-y-1">
            <p>• 게임 생성은 무료입니다. 실제 오라클 실행 시에만 100 TON의 수수료가 부과됩니다.</p>
            <p>• 참가자들이 베팅한 토큰의 90%가 승자에게 분배되고, 10%는 트레저리로 이동합니다.</p>
            <p>• 모든 참가자가 서명한 후 게임 생성자가 게임을 시작할 수 있습니다.</p>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !isConnected}
          className="w-full btn-primary flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              게임 생성 중...
            </>
          ) : (
            <>
              <Swords className="w-4 h-4" />
              게임 만들기
            </>
          )}
        </button>

        {!isConnected && (
          <p className="text-center text-sm text-slate-500">
            게임을 만들려면 지갑을 연결해주세요
          </p>
        )}
      </form>
    </div>
  );
}