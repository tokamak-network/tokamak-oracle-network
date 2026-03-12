'use client';

import { useState, useEffect } from 'react';
import { 
  Share2, 
  Copy, 
  CheckCircle, 
  QrCode, 
  X as TwitterIcon,
  MessageCircle,
  Hash,
  Download,
  Eye,
  EyeOff
} from 'lucide-react';
import { Hex } from 'viem';
import QRCode from 'qrcode';
import { formatGameKey } from '@/lib/battleSigning';
import { OffchainBattleGame } from '@/lib/battleStorage';
import { cn } from '@/lib/utils';

interface GameShareCardProps {
  game: OffchainBattleGame;
  gameURL: string;
  className?: string;
}

export function GameShareCard({ game, gameURL, className }: GameShareCardProps) {
  const [copied, setCopied] = useState(false);
  const [qrCodeURL, setQrCodeURL] = useState<string>('');
  const [showQR, setShowQR] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [hasNativeShare, setHasNativeShare] = useState(false);

  // Check if native share is available
  useEffect(() => {
    setHasNativeShare(typeof window !== 'undefined' && 'share' in navigator);
  }, []);

  // Generate QR code
  const generateQRCode = async () => {
    if (qrCodeURL) {
      setShowQR(!showQR);
      return;
    }

    setQrLoading(true);
    try {
      const qrDataURL = await QRCode.toDataURL(gameURL, {
        width: 256,
        margin: 2,
        color: {
          dark: '#1e293b', // slate-800
          light: '#f8fafc', // slate-50
        },
        errorCorrectionLevel: 'M',
      });
      setQrCodeURL(qrDataURL);
      setShowQR(true);
    } catch (error) {
      console.error('Failed to generate QR code:', error);
    } finally {
      setQrLoading(false);
    }
  };

  // Copy URL to clipboard
  const copyURL = async () => {
    try {
      await navigator.clipboard.writeText(gameURL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy URL:', error);
    }
  };

  // Download QR code
  const downloadQR = () => {
    if (!qrCodeURL) return;
    
    const link = document.createElement('a');
    link.download = `oracle-battle-${formatGameKey(game.gameKey)}.png`;
    link.href = qrCodeURL;
    link.click();
  };

  // Share text templates
  const getShareText = (platform: 'twitter' | 'telegram' | 'discord' | 'default') => {
    const baseText = `🎯 Join the Oracle Battle!\n\n"${game.prompt}"\n\n💰 Bet: ${Number(game.betAmount) / 1e18} TOKAMAK\n⏰ Execute: ${new Date(Number(game.executeAt) * 1000).toLocaleDateString()}\n\n${game.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'} Predict and share the prize!`;
    
    switch (platform) {
      case 'twitter':
        return `${baseText}\n\n#OracleBattle #Tokamak #DeFi\n\nJoin: ${gameURL}`;
      case 'telegram':
        return `${baseText}\n\n🔗 Join: ${gameURL}`;
      case 'discord':
        return `${baseText}\n\nLink: ${gameURL}`;
      default:
        return `${baseText}\n\n${gameURL}`;
    }
  };

  // Social share functions
  const shareToTwitter = () => {
    const text = encodeURIComponent(getShareText('twitter'));
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  const shareToTelegram = () => {
    const text = encodeURIComponent(getShareText('telegram'));
    window.open(`https://t.me/share/url?text=${text}`, '_blank');
  };

  const shareToNative = async () => {
    if (hasNativeShare) {
      try {
        await navigator.share({
          title: 'Join the Oracle Battle game!',
          text: getShareText('default'),
          url: gameURL,
        });
      } catch (error) {
        console.error('Failed to share:', error);
        copyURL();
      }
    } else {
      copyURL();
    }
  };

  return (
    <div className={cn('glass-card p-6 space-y-6', className)}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-brand/10 border border-brand/30">
          <Share2 className="w-5 h-5 text-brand" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-slate-200">Share Game</h3>
          <p className="text-sm text-slate-400">
            Invite friends and enjoy prediction battles together!
          </p>
        </div>
      </div>

      {/* Game Preview Card */}
      <div className="p-4 rounded-lg bg-gradient-to-r from-brand/5 to-purple-500/5 border border-brand/20">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-brand">
              {formatGameKey(game.gameKey)}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {game.responseFormat === 0 ? 'YES/NO' : 'UP/DOWN'}
            </span>
          </div>
          
          <h4 className="font-medium text-slate-200 line-clamp-2">
            {game.prompt}
          </h4>
          
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>💰 {Number(game.betAmount) / 1e18} TOKAMAK</span>
            <span>👥 {game.participants.length} joined</span>
            <span>⏰ {new Date(Number(game.executeAt) * 1000).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-slate-300">
          Quick Share
        </label>
        
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={copyURL}
            className={cn(
              'flex items-center justify-center gap-2 p-3 rounded-lg border transition-all',
              copied
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border-slate-700/50'
            )}
          >
            {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span className="text-sm font-medium">
              {copied ? 'Copied!' : 'Copy Invite Link'}
            </span>
          </button>
          
          <button
            onClick={generateQRCode}
            disabled={qrLoading}
            className={cn(
              'flex items-center justify-center gap-2 p-3 rounded-lg border transition-all',
              showQR && qrCodeURL
                ? 'bg-brand/10 text-brand border-brand/40'
                : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border-slate-700/50'
            )}
          >
            {qrLoading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : showQR ? (
              <>
                <EyeOff className="w-4 h-4" />
                <span className="text-sm font-medium">Hide QR</span>
              </>
            ) : (
              <>
                <QrCode className="w-4 h-4" />
                <span className="text-sm font-medium">QR Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* QR Code Display */}
      {showQR && qrCodeURL && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-slate-300">
              QR Code
            </label>
            <button
              onClick={downloadQR}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 border border-slate-700/50 transition-all"
            >
              <Download className="w-3 h-3" />
              Download
            </button>
          </div>
          
          <div className="flex justify-center p-4 rounded-lg bg-white">
            <img 
              src={qrCodeURL} 
              alt="Game QR Code" 
              className="w-48 h-48"
            />
          </div>
          
          <p className="text-xs text-center text-slate-500">
            Scan the QR code on mobile to join the game
          </p>
        </div>
      )}

      {/* Social Share Buttons */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-slate-300">
          Social Media Share
        </label>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Twitter */}
          <button
            onClick={shareToTwitter}
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/20 transition-all"
          >
            <TwitterIcon className="w-4 h-4" />
            <span className="text-sm font-medium">Twitter</span>
          </button>

          {/* Telegram */}
          <button
            onClick={shareToTelegram}
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-[#0088cc]/10 hover:bg-[#0088cc]/20 text-[#0088cc] border border-[#0088cc]/20 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="text-sm font-medium">Telegram</span>
          </button>

          {/* Native Share / Copy */}
          <button
            onClick={shareToNative}
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border border-slate-700/50 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span className="text-sm font-medium">
              {hasNativeShare ? 'More' : 'Copy'}
            </span>
          </button>
        </div>
      </div>

      {/* Tips */}
      <div className="p-3 rounded-lg bg-slate-900/40 border border-slate-800/40">
        <div className="text-xs text-slate-500 space-y-1">
          <p>💡 <strong>Share Tips:</strong></p>
          <p>• Share the QR Code with mobile friends for easy access</p>
          <p>• Sharing on Twitter can attract more participants</p>
          <p>• Enjoy battles with friends in your Telegram group</p>
        </div>
      </div>
    </div>
  );
}