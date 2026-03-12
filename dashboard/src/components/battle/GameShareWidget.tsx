'use client';

import { useState } from 'react';
import { 
  Share2, 
  QrCode, 
  Copy, 
  CheckCircle, 
  X as TwitterIcon,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Sparkles
} from 'lucide-react';
import { Hex } from 'viem';
import { OffchainBattleGame } from '@/lib/battleStorage';
import { formatGameKey, generateGameURL } from '@/lib/battleSigning';
import { cn } from '@/lib/utils';

interface GameShareWidgetProps {
  game: OffchainBattleGame;
  className?: string;
}

export function GameShareWidget({ game, className }: GameShareWidgetProps) {
  const [showFullShare, setShowFullShare] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const gameURL = generateGameURL(game.gameKey);

  // Quick copy function
  const quickCopy = async () => {
    try {
      await navigator.clipboard.writeText(gameURL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  // Quick social shares
  const shareToTwitter = () => {
    const text = encodeURIComponent(`🎯 Join Oracle Battle!\n\n"${game.prompt}"\n\n💰 ${Number(game.betAmount) / 1e18} TOKAMAK\n#OracleBattle #Tokamak\n\n${gameURL}`);
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  const shareToTelegram = () => {
    const text = encodeURIComponent(`🎯 Oracle Battle: ${game.prompt}\n\n💰 Bet: ${Number(game.betAmount) / 1e18} TOKAMAK\n🔗 ${gameURL}`);
    window.open(`https://t.me/share/url?text=${text}`, '_blank');
  };

  if (!showFullShare) {
    return (
      <div className={cn('glass-card p-4', className)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-brand/10 border border-brand/30">
              <Share2 className="w-4 h-4 text-brand" />
            </div>
            <div>
              <h4 className="text-sm font-medium text-slate-200">Share Game</h4>
              <p className="text-xs text-slate-500">Invite friends</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {/* Quick Actions */}
            <button
              onClick={quickCopy}
              className={cn(
                'p-2 rounded-lg transition-all',
                copied
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 border border-slate-700/50'
              )}
            >
              {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
            
            <button
              onClick={shareToTwitter}
              className="p-2 rounded-lg bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/20 transition-all"
            >
              <TwitterIcon className="w-4 h-4" />
            </button>
            
            <button
              onClick={() => setShowFullShare(true)}
              className="p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 border border-slate-700/50 transition-all"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        {copied && (
          <p className="text-xs text-emerald-400 mt-2 animate-in slide-in-from-bottom-2">
            ✓ Link copied
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={cn('glass-card p-6', className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-gradient-to-r from-brand to-purple-500">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-200">Share Game</h3>
            <p className="text-sm text-slate-400">Enjoy with more people!</p>
          </div>
        </div>
        
        <button
          onClick={() => setShowFullShare(false)}
          className="p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 border border-slate-700/50 transition-all"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
      </div>

      {/* Game Preview */}
      <div className="mb-6 p-4 rounded-lg bg-gradient-to-r from-brand/5 to-purple-500/5 border border-brand/20">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-mono text-brand">#{formatGameKey(game.gameKey)}</span>
          <div className="flex items-center gap-2">
            <span className="px-2 py-1 rounded text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {game.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'}
            </span>
          </div>
        </div>
        
        <h4 className="font-medium text-slate-200 mb-3 line-clamp-2">{game.prompt}</h4>
        
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1 text-amber-400">
            💰 {Number(game.betAmount) / 1e18} TOKAMAK
          </span>
          <span className="flex items-center gap-1 text-blue-400">
            👥 {game.participants.length}
          </span>
          <span className="flex items-center gap-1 text-slate-400">
            ⏰ {new Date(Number(game.executeAt) * 1000).toLocaleDateString()}
          </span>
        </div>
      </div>

      {/* Quick Share Buttons */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <button
          onClick={shareToTwitter}
          className="flex flex-col items-center gap-2 p-3 rounded-lg bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/20 transition-all"
        >
          <TwitterIcon className="w-5 h-5" />
          <span className="text-xs font-medium">Twitter</span>
        </button>

        <button
          onClick={shareToTelegram}
          className="flex flex-col items-center gap-2 p-3 rounded-lg bg-[#0088cc]/10 hover:bg-[#0088cc]/20 text-[#0088cc] border border-[#0088cc]/20 transition-all"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="text-xs font-medium">Telegram</span>
        </button>

        <button
          onClick={quickCopy}
          className={cn(
            'flex flex-col items-center gap-2 p-3 rounded-lg border transition-all',
            copied
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 border-slate-700/50'
          )}
        >
          {copied ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
          <span className="text-xs font-medium">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {/* Quick Link Actions */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-slate-300">Additional Options</label>
        <div className="flex items-center gap-2">
          <button
            onClick={quickCopy}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 p-2 rounded-lg border transition-all text-sm',
              copied
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border-slate-700/50'
            )}
          >
            {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
          
          <button
            onClick={() => setShowFullShare(false)}
            className="px-3 py-2 rounded-lg text-xs bg-brand/10 text-brand border border-brand/30 hover:bg-brand/20 transition-all"
          >
            QR & More
          </button>
        </div>
      </div>

      {/* Tips */}
      <div className="mt-4 p-3 rounded-lg bg-slate-900/40 border border-slate-800/40">
        <p className="text-xs text-slate-500">
          💡 <strong>Tip:</strong> Click "QR & More" for additional share options and QR code!
        </p>
      </div>
    </div>
  );
}